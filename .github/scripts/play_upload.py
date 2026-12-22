"""Uploads a signed .aab to a Google Play track as a DRAFT release.

A draft is never rolled out and never sent for review by this script: the
owner does that in Play Console. Used by .github/workflows/build-android.yml.
Needs the PLAY_SERVICE_ACCOUNT_JSON secret (see README).

Usage: play_upload.py <package> <aab> <track> <release name> [mapping.txt]
"""

import json
import os
import sys

from google.auth.exceptions import GoogleAuthError
from google.oauth2 import service_account
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload

SCOPE = "https://www.googleapis.com/auth/androidpublisher"


def releases_with_draft(existing: list, version_code: int, name: str) -> list:
    """Keeps what is live on the track and replaces any older draft."""
    kept = [r for r in existing if r.get("status") != "draft"]
    draft = {"name": name, "versionCodes": [str(version_code)], "status": "draft"}
    return kept + [draft]


def commit(edits, package: str, edit_id: str) -> None:
    """Commits without sending anything for review.

    Apps with a rejected or pending update need changesNotSentForReview=true;
    Google refuses that flag for apps where it does not apply. There a plain
    commit is right, and the release is still only a draft.

    Google's default for an app that is in review is to cancel that review and
    resubmit everything, so always ask for an error instead.
    """
    args = {
        "packageName": package,
        "editId": edit_id,
        "changesInReviewBehavior": "ERROR_IF_IN_REVIEW",
    }
    try:
        edits.commit(**args, changesNotSentForReview=True).execute()
    except HttpError as e:
        if e.status_code != 400 or "changesNotSentForReview" not in str(e):
            raise
        edits.commit(**args).execute()


def upload(play, package: str, aab: str, track: str, name: str, mapping) -> int:
    edits = play.edits()
    edit_id = edits.insert(packageName=package, body={}).execute()["id"]

    version_code = edits.bundles().upload(
        packageName=package,
        editId=edit_id,
        media_body=MediaFileUpload(aab, mimetype="application/octet-stream", resumable=True),
    ).execute(num_retries=3)["versionCode"]
    print(f"Uploaded {package}, versionCode {version_code}")

    if mapping and os.path.isfile(mapping):
        edits.deobfuscationfiles().upload(
            packageName=package,
            editId=edit_id,
            apkVersionCode=version_code,
            deobfuscationFileType="proguard",
            media_body=MediaFileUpload(
                mapping, mimetype="application/octet-stream", resumable=True
            ),
        ).execute(num_retries=3)
        print("Uploaded the R8 mapping file (readable crash reports)")

    current = edits.tracks().get(packageName=package, editId=edit_id, track=track).execute()
    edits.tracks().update(
        packageName=package,
        editId=edit_id,
        track=track,
        body={
            "track": track,
            "releases": releases_with_draft(current.get("releases", []), version_code, name),
        },
    ).execute()
    commit(edits, package, edit_id)
    return version_code


def main() -> int:
    package, aab, track, name = sys.argv[1:5]
    mapping = sys.argv[5] if len(sys.argv) > 5 else None
    try:
        info = json.loads(os.environ["PLAY_SERVICE_ACCOUNT_JSON"])
        creds = service_account.Credentials.from_service_account_info(info, scopes=[SCOPE])
    except (ValueError, KeyError):
        # Never print the exception: it can quote parts of the key.
        print("::error::PLAY_SERVICE_ACCOUNT_JSON is not a service account key. "
              "Paste the whole JSON file into the secret.")
        return 1
    try:
        play = build("androidpublisher", "v3", credentials=creds, cache_discovery=False)
        code = upload(play, package, aab, track, name, mapping)
    except HttpError as e:
        print(f"::error::Google Play refused the upload ({e.status_code}): {e.reason}")
        if "ALREADY_IN_REVIEW" in str(e) or b"ALREADY_IN_REVIEW" in e.content:
            print("::error::This app has changes in review. Nothing was changed. Wait for the "
                  "review to finish, then run the build again.")
        elif e.status_code in (401, 403):
            print("::error::Check that the Google Play Android Developer API is enabled and "
                  "that the service account is invited in Play Console (Users and permissions).")
        elif e.status_code == 404:
            print("::error::App not found. Create it in Play Console and upload its "
                  "first bundle by hand once.")
        return 1
    except GoogleAuthError as e:
        print(f"::error::Google rejected the service account key ({type(e).__name__}). "
              "Create a new JSON key and update PLAY_SERVICE_ACCOUNT_JSON.")
        return 1
    print(f"Draft release {name} (versionCode {code}) is on the '{track}' track. "
          "Nothing was rolled out or sent for review.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
