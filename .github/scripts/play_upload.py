"""Uploads a signed .aab to a Google Play track as a draft release.

Used by .github/workflows/build-android.yml when "upload_to_play" is ticked.
Needs the PLAY_SERVICE_ACCOUNT_JSON secret (a Play Console service account
key). The app's very first bundle must be uploaded by hand in Play Console;
this is for later builds.

Usage: play_upload.py <package_name> <aab> <track> [mapping.txt]
"""

import json
import os
import sys

from google.auth.exceptions import RefreshError
from google.oauth2 import service_account
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload


def main() -> int:
    package, aab, track = sys.argv[1:4]
    mapping = sys.argv[4] if len(sys.argv) > 4 else None

    info = json.loads(os.environ["PLAY_SERVICE_ACCOUNT_JSON"])
    creds = service_account.Credentials.from_service_account_info(
        info, scopes=["https://www.googleapis.com/auth/androidpublisher"]
    )
    play = build("androidpublisher", "v3", credentials=creds, cache_discovery=False)
    edits = play.edits()

    edit_id = edits.insert(packageName=package, body={}).execute()["id"]
    print(f"Opened edit {edit_id} for {package}")

    bundle = edits.bundles().upload(
        packageName=package,
        editId=edit_id,
        media_body=MediaFileUpload(aab, mimetype="application/octet-stream", resumable=True),
    ).execute()
    version_code = bundle["versionCode"]
    print(f"Uploaded bundle, versionCode {version_code}")

    if mapping and os.path.isfile(mapping):
        edits.deobfuscationfiles().upload(
            packageName=package,
            editId=edit_id,
            apkVersionCode=version_code,
            deobfuscationFileType="proguard",
            media_body=MediaFileUpload(mapping, mimetype="application/octet-stream"),
        ).execute()
        print("Uploaded R8 mapping file")

    edits.tracks().update(
        packageName=package,
        editId=edit_id,
        track=track,
        body={
            "track": track,
            "releases": [{"versionCodes": [str(version_code)], "status": "draft"}],
        },
    ).execute()
    edits.commit(packageName=package, editId=edit_id).execute()
    print(f"Draft release with versionCode {version_code} created on the '{track}' track.")
    print("Open Play Console to review and roll it out.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except HttpError as e:
        print(f"::error::Google Play API error {e.status_code}: {e.reason}")
        if e.status_code in (401, 403):
            print("::error::Check that the service account was invited in Play Console "
                  "(Users and permissions) with release permissions for this app.")
        if e.status_code == 404:
            print("::error::App not found. Create it in Play Console and upload the "
                  "first bundle by hand before using automatic upload.")
        sys.exit(1)
    except RefreshError as e:
        print(f"::error::Google rejected the service account key: {e}")
        print("::error::Re-create the JSON key in Google Cloud and paste the whole file "
              "into the PLAY_SERVICE_ACCOUNT_JSON secret.")
        sys.exit(1)
    except (ValueError, KeyError) as e:
        print(f"::error::PLAY_SERVICE_ACCOUNT_JSON is not a valid service account JSON: {e}")
        sys.exit(1)
