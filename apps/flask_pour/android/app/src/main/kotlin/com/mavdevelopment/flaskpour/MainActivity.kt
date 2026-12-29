package com.mavdevelopment.flaskpour

import android.content.Context
import android.media.AudioManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        // Lets lib/services/music.dart stay quiet while the player's own music is on.
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "mav/audio")
            .setMethodCallHandler { call, result ->
                if (call.method == "isMusicActive") {
                    val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
                    result.success(audio.isMusicActive)
                } else {
                    result.notImplemented()
                }
            }
    }
}
