package bobs.armytracker

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Matrix
import android.graphics.RectF
import android.util.AttributeSet
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import androidx.appcompat.widget.AppCompatImageView
import kotlin.math.max
import kotlin.math.min

/**
 * ImageView that starts fit-to-width (top-aligned) and supports pinch-zoom + pan.
 * Used by [PdfViewerActivity] so landscape pages fill screen width and remain zoomable.
 */
class ZoomableImageView
@JvmOverloads
constructor(
    context: Context,
    attrs: AttributeSet? = null,
) : AppCompatImageView(context, attrs) {

  private val imgMatrix = Matrix()
  private val drawableRect = RectF()
  private val viewRect = RectF()

  private var baseScale = 1f
  private var minScale = 1f
  private var maxScale = 5f
  private var currentScale = 1f

  private var lastFocusX = 0f
  private var lastFocusY = 0f
  private var isScaling = false

  private val scaleDetector =
      ScaleGestureDetector(
          context,
          object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
            override fun onScaleBegin(detector: ScaleGestureDetector): Boolean {
              isScaling = true
              lastFocusX = detector.focusX
              lastFocusY = detector.focusY
              return true
            }

            override fun onScale(detector: ScaleGestureDetector): Boolean {
              var factor = detector.scaleFactor
              val target = currentScale * factor
              when {
                target < minScale -> factor = minScale / currentScale
                target > maxScale -> factor = maxScale / currentScale
              }
              imgMatrix.postScale(factor, factor, detector.focusX, detector.focusY)
              currentScale *= factor
              // Keep focus under fingers while pinching.
              imgMatrix.postTranslate(detector.focusX - lastFocusX, detector.focusY - lastFocusY)
              lastFocusX = detector.focusX
              lastFocusY = detector.focusY
              clampTranslation()
              imageMatrix = imgMatrix
              return true
            }

            override fun onScaleEnd(detector: ScaleGestureDetector) {
              isScaling = false
            }
          },
      )

  private val gestureDetector =
      GestureDetector(
          context,
          object : GestureDetector.SimpleOnGestureListener() {
            override fun onDown(e: MotionEvent): Boolean = true

            override fun onDoubleTap(e: MotionEvent): Boolean {
              if (currentScale > baseScale * 1.05f) {
                resetToFitWidth()
              } else {
                val target = min(maxScale, baseScale * 2.5f)
                val factor = target / currentScale
                imgMatrix.postScale(factor, factor, e.x, e.y)
                currentScale = target
                clampTranslation()
                imageMatrix = imgMatrix
              }
              return true
            }

            override fun onScroll(
                e1: MotionEvent?,
                e2: MotionEvent,
                distanceX: Float,
                distanceY: Float,
            ): Boolean {
              if (isScaling) {
                return false
              }
              imgMatrix.postTranslate(-distanceX, -distanceY)
              clampTranslation()
              imageMatrix = imgMatrix
              return true
            }
          },
      )

  init {
    scaleType = ScaleType.MATRIX
    isClickable = true
  }

  override fun setImageBitmap(bm: android.graphics.Bitmap?) {
    super.setImageBitmap(bm)
    post { resetToFitWidth() }
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    if (w > 0 && h > 0 && drawable != null) {
      resetToFitWidth()
    }
  }

  /** Fit image to view width, top-aligned (scroll/pan for the rest). */
  fun resetToFitWidth() {
    val d = drawable ?: return
    val vw = (width - paddingLeft - paddingRight).toFloat()
    val vh = (height - paddingTop - paddingBottom).toFloat()
    if (vw <= 0f || vh <= 0f) {
      return
    }
    val dw = d.intrinsicWidth.toFloat().coerceAtLeast(1f)
    val dh = d.intrinsicHeight.toFloat().coerceAtLeast(1f)

    baseScale = vw / dw
    minScale = baseScale
    maxScale = max(baseScale * 5f, baseScale + 0.01f)
    currentScale = baseScale

    imgMatrix.reset()
    imgMatrix.setScale(baseScale, baseScale)
    // Top-align; horizontally fill (no leftover side gaps at min zoom).
    val scaledH = dh * baseScale
    val dy = if (scaledH < vh) 0f else 0f
    imgMatrix.postTranslate(0f, dy)
    clampTranslation()
    imageMatrix = imgMatrix
  }

  private fun clampTranslation() {
    val d = drawable ?: return
    drawableRect.set(
        0f,
        0f,
        d.intrinsicWidth.toFloat(),
        d.intrinsicHeight.toFloat(),
    )
    imgMatrix.mapRect(drawableRect)
    viewRect.set(
        paddingLeft.toFloat(),
        paddingTop.toFloat(),
        (width - paddingRight).toFloat(),
        (height - paddingBottom).toFloat(),
    )

    var dx = 0f
    var dy = 0f

    if (drawableRect.width() <= viewRect.width()) {
      dx = viewRect.centerX() - drawableRect.centerX()
    } else {
      if (drawableRect.left > viewRect.left) {
        dx = viewRect.left - drawableRect.left
      } else if (drawableRect.right < viewRect.right) {
        dx = viewRect.right - drawableRect.right
      }
    }

    if (drawableRect.height() <= viewRect.height()) {
      // Prefer top alignment when the page is shorter than the viewport.
      dy = viewRect.top - drawableRect.top
    } else {
      if (drawableRect.top > viewRect.top) {
        dy = viewRect.top - drawableRect.top
      } else if (drawableRect.bottom < viewRect.bottom) {
        dy = viewRect.bottom - drawableRect.bottom
      }
    }

    if (dx != 0f || dy != 0f) {
      imgMatrix.postTranslate(dx, dy)
    }
  }

  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (event.actionMasked == MotionEvent.ACTION_DOWN) {
      parent?.requestDisallowInterceptTouchEvent(true)
    }
    scaleDetector.onTouchEvent(event)
    gestureDetector.onTouchEvent(event)
    return true
  }
}
