package com.gyanichacha.app

import android.app.Activity
import android.content.Intent
import android.view.WindowManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private var pending: Pair<ByteArray, MethodChannel.Result>? = null

    override fun configureFlutterEngine(engine: FlutterEngine) {
        super.configureFlutterEngine(engine)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        MethodChannel(engine.dartExecutor.binaryMessenger, "com.gyanichacha.app/files")
            .setMethodCallHandler { call, result ->
                val name = call.argument<String>("name")
                val bytes = call.argument<ByteArray>("data")
                if (call.method != "save" || name !in setOf("account.json","progress.pdf") ||
                    bytes == null || pending != null) {
                    result.error("invalid","Export unavailable",null)
                    return@setMethodCallHandler
                }
                pending = bytes to result
                try {
                    startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = if (name == "account.json") "application/json" else "application/pdf"
                        putExtra(Intent.EXTRA_TITLE, name)
                    }, 703)
                } catch (_: Exception) {
                    pending = null
                    result.error("unavailable","No file picker",null)
                }
            }
    }
    @Deprecated("Flutter activity result bridge")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode != 703) {
            super.onActivityResult(requestCode,resultCode,data)
            return
        }
        val (bytes, result) = pending ?: return
        pending = null
        val destination = data?.data
        if (resultCode != Activity.RESULT_OK || destination?.scheme != "content") {
            result.success(null)
            return
        }
        Thread {
            try {
                requireNotNull(contentResolver.openOutputStream(destination, "wt")).use { it.write(bytes) }
                runOnUiThread { result.success(null) }
            } catch (_: Exception) {
                runOnUiThread { result.error("write","Could not save",null) }
            }
        }.start()
    }
}
