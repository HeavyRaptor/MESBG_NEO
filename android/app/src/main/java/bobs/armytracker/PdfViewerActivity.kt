package bobs.armytracker

import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.pdf.PdfRenderer
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.util.Log
import android.view.ViewTreeObserver
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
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

  private lateinit var pageImage: ZoomableImageView
  private lateinit var pageLabel: TextView
  private lateinit var prevBtn: TextView
  private lateinit var nextBtn: TextView

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContentView(R.layout.activity_pdf_viewer)

    pageImage = findViewById(R.id.pageImage)
    pageLabel = findViewById(R.id.pageLabel)
    prevBtn = findViewById(R.id.prevBtn)
    nextBtn = findViewById(R.id.nextBtn)
    findViewById<TextView>(R.id.closeBtn).setOnClickListener { finish() }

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
    private const val STATE_INDEX = "pdf_current_index"
    /** Longest edge cap (px). */
    private const val MAX_EDGE_PX = 2048
    /** ~32MB ARGB — safely under Canvas draw limits. */
    private const val MAX_PIXELS = 8_000_000L
  }
}
