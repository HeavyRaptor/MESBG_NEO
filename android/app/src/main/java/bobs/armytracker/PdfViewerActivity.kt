package bobs.armytracker

import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.pdf.PdfRenderer
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.util.Log
import android.view.View
import android.view.ViewTreeObserver
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.facebook.react.ReactApplication
import com.facebook.react.bridge.Arguments
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sqrt

/**
 * In-app PDF page viewer. Renders each page to a bitmap sized for the current
 * viewport width, shown in [ZoomableImageView] (fit-width + pinch-zoom / pan).
 *
 * Bitmap size is capped — Android Canvas rejects draws above ~100MB
 * (`trying to draw too large bitmap`), which we hit on landscape×density.
 */
class PdfViewerActivity : AppCompatActivity() {

  private var renderer: PdfRenderer? = null
  private var fileDescriptor: ParcelFileDescriptor? = null
  private var currentIndex = 0
  private var currentBitmap: Bitmap? = null
  private var renderGeneration = 0
  private var rejectArmed = false
  private var resetArmed = false
  private var menuOpen = false
  private var softMatch = false
  private var characterName: String? = null
  private var matchBookId: String? = null
  private val mainHandler = Handler(Looper.getMainLooper())
  private val disarmConfirm = Runnable {
    rejectArmed = false
    resetArmed = false
    rejectBtn?.text = "Reject"
    resetBtn?.text = "Reset"
  }

  private lateinit var pageImage: ZoomableImageView
  private lateinit var pageLabel: TextView
  private lateinit var prevBtn: TextView
  private lateinit var nextBtn: TextView
  private var setBtn: TextView? = null
  private var rejectBtn: TextView? = null
  private var resetBtn: TextView? = null
  private var overflowBtn: TextView? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
      window.isNavigationBarContrastEnforced = false
    }
    setContentView(R.layout.activity_pdf_viewer)

    pageImage = findViewById(R.id.pageImage)
    pageLabel = findViewById(R.id.pageLabel)
    prevBtn = findViewById(R.id.prevBtn)
    nextBtn = findViewById(R.id.nextBtn)
    setBtn = findViewById(R.id.setBtn)
    rejectBtn = findViewById(R.id.rejectBtn)
    resetBtn = findViewById(R.id.resetBtn)
    overflowBtn = findViewById(R.id.overflowBtn)
    findViewById<TextView>(R.id.closeBtn).setOnClickListener { finish() }

    characterName = intent.getStringExtra(EXTRA_CHARACTER_NAME)
    matchBookId = intent.getStringExtra(EXTRA_BOOK_ID)
    softMatch = intent.getBooleanExtra(EXTRA_SOFT_MATCH, false)
    if (!characterName.isNullOrBlank() && !matchBookId.isNullOrBlank()) {
      // SET / Reject / Reset live under ⋮ for every character match (soft or high).
      overflowBtn?.visibility = View.VISIBLE
      overflowBtn?.setOnClickListener { toggleMenu() }
      setBtn?.setOnClickListener { onSetTapped() }
      rejectBtn?.setOnClickListener { onRejectTapped() }
      resetBtn?.setOnClickListener { onResetTapped() }
      // Soft (`?`) opens start with ⋮ expanded so SET is immediate.
      if (softMatch) {
        menuOpen = true
        setBtn?.visibility = View.VISIBLE
        rejectBtn?.visibility = View.VISIBLE
        resetBtn?.visibility = View.VISIBLE
      }
    }

    val path = intent.getStringExtra(EXTRA_PATH)
    val pageOneBased = intent.getIntExtra(EXTRA_PAGE, 1).coerceAtLeast(1)
    if (path.isNullOrBlank()) {
      Toast.makeText(this, "Missing PDF path", Toast.LENGTH_SHORT).show()
      finish()
      return
    }
    val file = File(path)
    if (!file.exists()) {
      Toast.makeText(this, "PDF not found", Toast.LENGTH_SHORT).show()
      finish()
      return
    }

    try {
      fileDescriptor =
          ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
      renderer = PdfRenderer(fileDescriptor!!)
      val pageCount = renderer!!.pageCount
      if (pageCount <= 0) {
        Toast.makeText(this, "Empty PDF", Toast.LENGTH_SHORT).show()
        finish()
        return
      }
      currentIndex =
          savedInstanceState?.getInt(STATE_INDEX)
              ?: (pageOneBased - 1).coerceIn(0, pageCount - 1)
      scheduleShowPage(currentIndex)
    } catch (e: Exception) {
      Toast.makeText(this, "Could not open PDF: ${e.message}", Toast.LENGTH_LONG)
          .show()
      finish()
      return
    }

    prevBtn.setOnClickListener {
      if (currentIndex > 0) {
        scheduleShowPage(currentIndex - 1)
      }
    }
    nextBtn.setOnClickListener {
      val count = renderer?.pageCount ?: 0
      if (currentIndex < count - 1) {
        scheduleShowPage(currentIndex + 1)
      }
    }
  }

  private fun toggleMenu() {
    menuOpen = !menuOpen
    rejectArmed = false
    resetArmed = false
    rejectBtn?.text = "Reject"
    resetBtn?.text = "Reset"
    mainHandler.removeCallbacks(disarmConfirm)
    val vis = if (menuOpen) View.VISIBLE else View.GONE
    setBtn?.visibility = vis
    rejectBtn?.visibility = vis
    resetBtn?.visibility = vis
  }

  private fun onSetTapped() {
    val name = characterName
    val bookId = matchBookId
    if (name.isNullOrBlank() || bookId.isNullOrBlank()) {
      return
    }
    val page = currentIndex + 1
    // Visible page — not the original soft algo guess.
    // Persist to disk first: PDF→JS events are unreliable while this activity
    // is foreground (EPUB confirms in-JS and works; ME PDF did not).
    PendingBookMatchStore.enqueue(
        this,
        ACTION_CONFIRM,
        name,
        bookId,
        page,
    )
    emitMatchEvent(EVENT_MATCH_CONFIRMED, name, bookId, page)
    softMatch = false
    // Keep SET available under ⋮; just collapse the menu.
    menuOpen = false
    setBtn?.visibility = View.GONE
    rejectBtn?.visibility = View.GONE
    resetBtn?.visibility = View.GONE
  }

  private fun onRejectTapped() {
    val name = characterName
    val bookId = matchBookId
    if (name.isNullOrBlank() || bookId.isNullOrBlank()) {
      return
    }
    if (!rejectArmed) {
      rejectArmed = true
      resetArmed = false
      resetBtn?.text = "Reset"
      rejectBtn?.text = "Sure?"
      mainHandler.removeCallbacks(disarmConfirm)
      mainHandler.postDelayed(disarmConfirm, 3000L)
      return
    }
    mainHandler.removeCallbacks(disarmConfirm)
    rejectArmed = false
    val page = currentIndex + 1
    PendingBookMatchStore.enqueue(this, ACTION_REJECT, name, bookId, page)
    emitMatchEvent(EVENT_MATCH_REJECTED, name, bookId, page)
    finish()
  }

  private fun onResetTapped() {
    val name = characterName
    if (name.isNullOrBlank()) {
      return
    }
    if (!resetArmed) {
      resetArmed = true
      rejectArmed = false
      rejectBtn?.text = "Reject"
      resetBtn?.text = "Sure?"
      mainHandler.removeCallbacks(disarmConfirm)
      mainHandler.postDelayed(disarmConfirm, 3000L)
      return
    }
    mainHandler.removeCallbacks(disarmConfirm)
    resetArmed = false
    val page = currentIndex + 1
    PendingBookMatchStore.enqueue(this, ACTION_RESET, name, matchBookId, page)
    emitMatchEvent(EVENT_MATCH_RESET, name, matchBookId, page)
    finish()
  }

  private fun emitMatchEvent(
      event: String,
      characterName: String,
      bookId: String?,
      page: Int,
  ) {
    try {
      val app = application as? ReactApplication ?: return
      val ctx = app.reactNativeHost.reactInstanceManager.currentReactContext ?: return
      val map = Arguments.createMap().apply {
        putString("characterName", characterName)
        if (!bookId.isNullOrBlank()) {
          putString("bookId", bookId)
        }
        putInt("page", page)
      }
      // Prefer emitDeviceEvent (reliably reaches JS DeviceEventEmitter).
      ctx.emitDeviceEvent(event, map)
    } catch (e: Exception) {
      Log.w(TAG, "Could not emit $event", e)
      try {
        val app = application as? ReactApplication ?: return
        val ctx = app.reactNativeHost.reactInstanceManager.currentReactContext ?: return
        val map = Arguments.createMap().apply {
          putString("characterName", characterName)
          if (!bookId.isNullOrBlank()) {
            putString("bookId", bookId)
          }
          putInt("page", page)
        }
        ctx
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(event, map)
      } catch (e2: Exception) {
        Log.w(TAG, "Fallback emit $event failed", e2)
      }
    }
  }

  override fun onSaveInstanceState(outState: Bundle) {
    super.onSaveInstanceState(outState)
    outState.putInt(STATE_INDEX, currentIndex)
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    // Wait for the view to adopt the new width before re-rendering.
    scheduleShowPage(currentIndex)
  }

  /** Post until [pageImage] has a real laid-out width, then render. */
  private fun scheduleShowPage(index: Int) {
    val gen = ++renderGeneration
    fun attempt() {
      if (gen != renderGeneration || isFinishing || isDestroyed) {
        return
      }
      if (pageImage.width <= 0) {
        pageImage.viewTreeObserver.addOnGlobalLayoutListener(
            object : ViewTreeObserver.OnGlobalLayoutListener {
              override fun onGlobalLayout() {
                if (pageImage.viewTreeObserver.isAlive) {
                  pageImage.viewTreeObserver.removeOnGlobalLayoutListener(this)
                }
                if (gen == renderGeneration) {
                  showPage(index)
                }
              }
            },
        )
        pageImage.requestLayout()
        return
      }
      showPage(index)
    }
    pageImage.post { attempt() }
  }

  private fun targetRenderWidth(): Int {
    val viewW = pageImage.width.takeIf { it > 0 } ?: resources.displayMetrics.widthPixels
    // Mild sharpening only — keep well under Canvas's ~100MB draw limit.
    val boost = resources.displayMetrics.density.coerceIn(1f, 1.25f)
    return max(1, min(MAX_EDGE_PX, (viewW * boost).roundToInt()))
  }

  private fun showPage(index: Int) {
    val pdf = renderer ?: return
    if (isFinishing || isDestroyed) {
      return
    }
    if (index < 0 || index >= pdf.pageCount) {
      return
    }

    try {
      pdf.openPage(index).use { page ->
        val maxWidth = targetRenderWidth()
        var scale = maxWidth.toFloat() / page.width.toFloat()
        var width = maxWidth
        var height = max(1, (page.height * scale).roundToInt())

        val pixels = width.toLong() * height.toLong()
        if (pixels > MAX_PIXELS) {
          val factor = sqrt(MAX_PIXELS.toDouble() / pixels.toDouble())
          width = max(1, (width * factor).roundToInt())
          height = max(1, (height * factor).roundToInt())
          scale = width.toFloat() / page.width.toFloat()
        }

        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)

        // Detach old bitmap before recycle so ImageView never draws a recycled one.
        pageImage.setImageBitmap(null)
        currentBitmap?.recycle()
        currentBitmap = bitmap
        pageImage.setImageBitmap(bitmap)
      }
    } catch (e: OutOfMemoryError) {
      Log.e(TAG, "OOM rendering page $index", e)
      Toast.makeText(this, "Page too large to render", Toast.LENGTH_SHORT).show()
      return
    } catch (e: Exception) {
      Log.e(TAG, "Failed to render page $index", e)
      Toast.makeText(this, "Could not render page", Toast.LENGTH_SHORT).show()
      return
    }

    currentIndex = index
    pageLabel.text = "PAGE ${index + 1} / ${pdf.pageCount}"
    prevBtn.alpha = if (index > 0) 1f else 0.35f
    nextBtn.alpha = if (index < pdf.pageCount - 1) 1f else 0.35f
  }

  override fun onDestroy() {
    mainHandler.removeCallbacks(disarmConfirm)
    renderGeneration++
    pageImage.setImageBitmap(null)
    currentBitmap?.recycle()
    currentBitmap = null
    renderer?.close()
    renderer = null
    fileDescriptor?.close()
    fileDescriptor = null
    super.onDestroy()
  }

  companion object {
    private const val TAG = "PdfViewerActivity"
    const val EXTRA_PATH = "pdf_path"
    const val EXTRA_PAGE = "pdf_page"
    const val EXTRA_CHARACTER_NAME = "pdf_character_name"
    const val EXTRA_BOOK_ID = "pdf_book_id"
    const val EXTRA_SOFT_MATCH = "pdf_soft_match"
    const val EVENT_MATCH_REJECTED = "mesbgBookMatchRejected"
    const val EVENT_MATCH_CONFIRMED = "mesbgBookMatchConfirmed"
    const val EVENT_MATCH_RESET = "mesbgBookMatchReset"
    const val ACTION_CONFIRM = "confirm"
    const val ACTION_REJECT = "reject"
    const val ACTION_RESET = "reset"
    private const val STATE_INDEX = "pdf_current_index"
    /** Longest edge cap (px). */
    private const val MAX_EDGE_PX = 2048
    /** ~32MB ARGB — safely under Canvas draw limits. */
    private const val MAX_PIXELS = 8_000_000L
  }
}
