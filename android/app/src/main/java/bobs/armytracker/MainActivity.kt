package bobs.armytracker

import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.os.Build
import android.os.Bundle
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "MesbgArmyTracker"

  /**
   * Phones stay portrait-only; tablets (sw >= 600dp) may rotate freely.
   */
  override fun onCreate(savedInstanceState: Bundle?) {
    applyOrientationForDevice()
    super.onCreate(savedInstanceState)
    // RN edge-to-edge turns contrast enforcement on, which paints a grey scrim over the
    // gesture bar and makes the themed background look cut off. Keep bars transparent and
    // let the React root background fill the screen; JS applies bottom inset on the CTA.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      window.isNavigationBarContrastEnforced = false
    }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    // singleTask: adb re-seed recreates so JS remounts with fresh launch options.
    if (BuildConfig.DEBUG && intent.getBooleanExtra(EXTRA_SEED_DEMO, false)) {
      recreate()
    }
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    // Do NOT call setRequestedOrientation here — re-asserting it mid-rotation
    // can restart the config change and crash WebView/React (EPUB on phone).
  }

  private fun applyOrientationForDevice() {
    val smallestWidthDp = resources.configuration.smallestScreenWidthDp
    val target =
        when {
          smallestWidthDp >= 600 -> ActivityInfo.SCREEN_ORIENTATION_FULL_USER
          // EPUB reader (and similar overlays) may temporarily unlock phone rotation.
          allowPhoneRotation -> ActivityInfo.SCREEN_ORIENTATION_FULL_USER
          else -> ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
        }
    if (requestedOrientation != target) {
      requestedOrientation = target
    }
  }

  /** Called from JS / BookDocuments when an in-app reader needs landscape. */
  fun setPhoneRotationAllowed(allowed: Boolean) {
    allowPhoneRotation = allowed
    applyOrientationForDevice()
  }

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      object : DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled) {
        override fun getLaunchOptions(): Bundle? {
          if (!BuildConfig.DEBUG) {
            return null
          }
          val seed = intent?.getBooleanExtra(EXTRA_SEED_DEMO, false) == true
          if (!seed) {
            return null
          }
          return Bundle().apply { putBoolean("seedDemo", true) }
        }
      }

  companion object {
    const val EXTRA_SEED_DEMO = "seed_demo"

    @Volatile
    var allowPhoneRotation: Boolean = false
  }
}
