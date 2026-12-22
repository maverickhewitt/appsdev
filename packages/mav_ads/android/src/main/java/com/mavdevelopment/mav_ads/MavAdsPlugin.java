package com.mavdevelopment.mav_ads;

import androidx.annotation.NonNull;
import io.flutter.embedding.engine.plugins.FlutterPlugin;

/**
 * Does nothing at runtime. It makes mav_ads an Android plugin, so the
 * dependency and R8 rules in this folder reach every app automatically.
 */
public final class MavAdsPlugin implements FlutterPlugin {
  @Override
  public void onAttachedToEngine(@NonNull FlutterPluginBinding binding) {}

  @Override
  public void onDetachedFromEngine(@NonNull FlutterPluginBinding binding) {}
}
