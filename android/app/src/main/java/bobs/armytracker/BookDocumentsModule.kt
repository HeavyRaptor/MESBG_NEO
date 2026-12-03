package bobs.armytracker

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.util.Log
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import java.io.File
import java.io.FileOutputStream

class BookDocumentsModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  private var pickPromise: Promise? = null
  private var pendingBookId: String? = null

  private val activityEventListener: ActivityEventListener =
      object : BaseActivityEventListener() {
        override fun onActivityResult(
            activity: Activity,
            requestCode: Int,
            resultCode: Int,
            data: Intent?,
        ) {
          if (requestCode != REQUEST_PICK_PDF) {
            return
          }
          val promise = pickPromise
          val bookId = pendingBookId
          pickPromise = null
          pendingBookId = null
          if (promise == null || bookId == null) {
            return
          }
          if (resultCode != Activity.RESULT_OK || data?.data == null) {
            promise.reject("E_PICK_CANCELLED", "No PDF selected")
            return
          }
          try {
            val uri = data.data!!
            try {
              reactContext.contentResolver.takePersistableUriPermission(
                  uri,
                  Intent.FLAG_GRANT_READ_URI_PERMISSION,
              )
            } catch (e: SecurityException) {
              Log.w(NAME, "Persistable permission not available: ${e.message}")
            }
            val mime = reactContext.contentResolver.getType(uri)
            val displayName = queryDisplayName(uri)
            val ext = when {
              mime == "application/epub+zip" -> "epub"
              mime == "application/pdf" -> "pdf"
              displayName?.lowercase()?.endsWith(".epub") == true -> "epub"
              displayName?.lowercase()?.endsWith(".pdf") == true -> "pdf"
              else -> null
            }
            if (ext == null) {
              promise.reject("E_TYPE", "Unsupported file type (want PDF or EPUB)")
              return
            }
            // Replace any previous format / caches for this bookId.
            for (old in listOf("pdf", "epub")) {
              File(booksDir(), "$bookId.$old").takeIf { it.exists() }?.delete()
            }
            deleteRecursively(File(booksDir(), "$bookId-unpacked"))
            deleteRecursively(File(booksDir(), "$bookId-pdf-text"))
            val dest = File(booksDir(), "$bookId.$ext")
            dest.parentFile?.mkdirs()
            reactContext.contentResolver.openInputStream(uri).use { input ->
              if (input == null) {
                promise.reject("E_READ", "Could not read selected file")
                return
              }
              FileOutputStream(dest).use { output -> input.copyTo(output) }
            }
            val map = Arguments.createMap()
            map.putString("bookId", bookId)
            map.putString("path", dest.absolutePath)
            map.putString("format", ext)
            if (displayName != null) {
              map.putString("displayName", displayName)
            }
            promise.resolve(map)
          } catch (e: Exception) {
            promise.reject("E_IMPORT", e.message, e)
          }
        }
      }

  init {
    reactContext.addActivityEventListener(activityEventListener)
  }

  override fun getName(): String = NAME

  /** Required for RN NativeEventEmitter subscriptions (reject/confirm/reset). */
  @ReactMethod
  fun addListener(eventName: String) {
    // no-op — events are emitted via RCTDeviceEventEmitter / emitDeviceEvent
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // no-op
  }

  /**
   * Drain durable PDF viewer actions (SET / Reject / Reset) written while the
   * native activity was open. JS should call this on AppState active.
   */
  @ReactMethod
  fun pollPendingMatchActions(promise: Promise) {
    try {
      val arr = PendingBookMatchStore.drain(reactContext)
      val out = Arguments.createArray()
      for (i in 0 until arr.length()) {
        val obj = arr.optJSONObject(i) ?: continue
        val map = Arguments.createMap()
        map.putString("action", obj.optString("action"))
        map.putString("characterName", obj.optString("characterName"))
        if (obj.has("bookId") && !obj.isNull("bookId")) {
          map.putString("bookId", obj.optString("bookId"))
        }
        map.putInt("page", obj.optInt("page", 0))
        out.pushMap(map)
      }
      promise.resolve(out)
    } catch (e: Exception) {
      promise.reject("E_POLL_MATCH", e.message, e)
    }
  }

  /**
   * Phones are portrait-locked in [MainActivity]; unlock while an EPUB (or similar)
   * reader is open so it can rotate like [PdfViewerActivity].
   */
  @ReactMethod
  fun setPhoneRotationAllowed(allowed: Boolean, promise: Promise) {
    try {
      val activity = reactContext.currentActivity
      if (activity is MainActivity) {
        activity.runOnUiThread { activity.setPhoneRotationAllowed(allowed) }
      } else {
        MainActivity.allowPhoneRotation = allowed
        if (activity != null) {
          activity.runOnUiThread {
            activity.requestedOrientation =
                if (allowed) {
                  android.content.pm.ActivityInfo.SCREEN_ORIENTATION_FULL_USER
                } else {
                  android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
                }
          }
        }
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("E_ORIENTATION", e.message, e)
    }
  }

  /**
   * react-native-webview ties useWideViewPort to loadWithOverviewMode via
   * scalesPageToFit. For fixed-layout EPUBs we need wide viewport ON (honor
   * meta) and overview OFF (don't fit-all / height-letterbox).
   */
  @ReactMethod
  fun applyEpubWebViewSettings(promise: Promise) {
    try {
      val activity = reactContext.currentActivity
      if (activity == null) {
        promise.resolve(false)
        return
      }
      activity.runOnUiThread {
        try {
          var count = 0
          fun walk(view: android.view.View) {
            if (view is android.webkit.WebView) {
              if (!view.isAttachedToWindow) {
                return
              }
              try {
                view.settings.useWideViewPort = true
                view.settings.loadWithOverviewMode = false
                view.settings.builtInZoomControls = true
                view.settings.displayZoomControls = false
                count += 1
              } catch (_: Exception) {
                /* WebView mid-teardown during rotation */
              }
              return
            }
            if (view is android.view.ViewGroup) {
              for (i in 0 until view.childCount) {
                walk(view.getChildAt(i))
              }
            }
          }
          walk(activity.window.decorView)
          promise.resolve(count > 0)
        } catch (e: Exception) {
          // Never reject hard during rotation — JS fit can retry.
          promise.resolve(false)
        }
      }
    } catch (e: Exception) {
      promise.resolve(false)
    }
  }

  private fun booksDir(): File = File(reactContext.filesDir, "books")

  /** Prefer whatever format the user imported — PDF or EPUB. */
  private fun resolveBookFile(bookId: String): File? {
    val pdf = File(booksDir(), "$bookId.pdf")
    if (pdf.exists()) {
      return pdf
    }
    val epub = File(booksDir(), "$bookId.epub")
    if (epub.exists()) {
      return epub
    }
    return null
  }

  private fun queryDisplayName(uri: Uri): String? {
    return try {
      reactContext.contentResolver
          .query(uri, null, null, null, null)
          ?.use { cursor ->
            val idx =
                cursor.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME)
            if (idx >= 0 && cursor.moveToFirst()) cursor.getString(idx) else null
          }
    } catch (e: Exception) {
      null
    }
  }

  @ReactMethod
  fun pickAndStore(bookId: String, promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("E_NO_ACTIVITY", "No foreground activity")
      return
    }
    if (pickPromise != null) {
      promise.reject("E_BUSY", "A pick is already in progress")
      return
    }
    pickPromise = promise
    pendingBookId = bookId
    val intent =
        Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
          addCategory(Intent.CATEGORY_OPENABLE)
          type = "*/*"
          putExtra(
              Intent.EXTRA_MIME_TYPES,
              arrayOf("application/pdf", "application/epub+zip"),
          )
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
          addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
        }
    activity.startActivityForResult(intent, REQUEST_PICK_PDF)
  }

  @ReactMethod
  fun listStored(promise: Promise) {
    try {
      val dir = booksDir()
      val map = Arguments.createMap()
      if (dir.isDirectory) {
        dir.listFiles()?.forEach { file ->
          if (file.isFile &&
              (file.name.endsWith(".pdf") || file.name.endsWith(".epub"))) {
            val id = file.name.substringBeforeLast('.')
            map.putString(id, file.absolutePath)
          }
        }
      }
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("E_LIST", e.message, e)
    }
  }

  @ReactMethod
  fun removeStored(bookId: String, promise: Promise) {
    try {
      for (ext in listOf("pdf", "epub")) {
        val file = File(booksDir(), "$bookId.$ext")
        if (file.exists()) {
          file.delete()
        }
      }
      deleteRecursively(unpackedDir(bookId))
      deleteRecursively(File(booksDir(), "$bookId-pdf-text"))
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("E_REMOVE", e.message, e)
    }
  }

  @ReactMethod
  fun openStored(bookId: String, page: Int, options: ReadableMap?, promise: Promise) {
    try {
      val file = resolveBookFile(bookId)
      if (file == null) {
        promise.reject("E_MISSING", "Book file not imported")
        return
      }
      if (!file.name.endsWith(".pdf", ignoreCase = true)) {
        promise.reject(
            "E_FORMAT",
            "openStored is for PDF; open EPUB via the in-app reader",
        )
        return
      }
      val characterName =
          if (options != null && options.hasKey("characterName")) {
            options.getString("characterName")
          } else {
            null
          }
      val matchBookId =
          if (options != null && options.hasKey("bookId")) {
            options.getString("bookId")
          } else {
            bookId
          }
      val softMatch =
          options != null &&
              options.hasKey("softMatch") &&
              options.getBoolean("softMatch")
      // In-app viewer: system PDF apps usually ignore page extras/fragments.
      val view =
          Intent(reactContext, PdfViewerActivity::class.java).apply {
            putExtra(PdfViewerActivity.EXTRA_PATH, file.absolutePath)
            putExtra(PdfViewerActivity.EXTRA_PAGE, page.coerceAtLeast(1))
            putExtra(PdfViewerActivity.EXTRA_BOOK_ID, matchBookId)
            putExtra(PdfViewerActivity.EXTRA_SOFT_MATCH, softMatch)
            if (!characterName.isNullOrBlank()) {
              putExtra(PdfViewerActivity.EXTRA_CHARACTER_NAME, characterName)
            }
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
      reactContext.startActivity(view)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("E_OPEN", e.message, e)
    }
  }

  /** Unpack EPUB once and return spine as absolute file paths (1-based via JS). */
  @ReactMethod
  fun unpackEpub(bookId: String, promise: Promise) {
    try {
      val epub = File(booksDir(), "$bookId.epub")
      if (!epub.exists()) {
        promise.reject("E_MISSING", "EPUB not imported")
        return
      }
      val dest = unpackedDir(bookId)
      val marker = File(dest, ".unpacked")
      if (!marker.exists()) {
        deleteRecursively(dest)
        dest.mkdirs()
        unzip(epub, dest)
        marker.writeText("1")
      }
      val container = File(dest, "META-INF/container.xml").readText()
      val opfRel =
          Regex("""full-path="([^"]+)"""").find(container)?.groupValues?.get(1)
              ?: run {
                promise.reject("E_OPF", "No OPF in container.xml")
                return
              }
      val opfFile = File(dest, opfRel)
      val opfDir = opfFile.parentFile ?: dest
      val opf = opfFile.readText()
      val manifest = LinkedHashMap<String, String>()
      val itemRe =
          Regex(
              """<item\s+([^>]+)>""",
              RegexOption.IGNORE_CASE,
          )
      for (m in itemRe.findAll(opf)) {
        val attrs = m.groupValues[1]
        if (!attrs.contains("application/xhtml+xml", ignoreCase = true)) {
          continue
        }
        val id = Regex("""id="([^"]+)"""").find(attrs)?.groupValues?.get(1) ?: continue
        val href =
            Regex("""href="([^"]+)"""").find(attrs)?.groupValues?.get(1) ?: continue
        manifest[id] = href
      }
      val spine = Arguments.createArray()
      val itemrefRe = Regex("""<itemref\s+[^>]*idref="([^"]+)"""", RegexOption.IGNORE_CASE)
      for (m in itemrefRe.findAll(opf)) {
        val href = manifest[m.groupValues[1]] ?: continue
        val abs = File(opfDir, href).canonicalFile
        spine.pushString(abs.absolutePath)
      }
      val map = Arguments.createMap()
      map.putString("baseDir", dest.absolutePath)
      map.putString("opfDir", opfDir.absolutePath)
      map.putArray("spine", spine)
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("E_UNPACK", e.message, e)
    }
  }

  @ReactMethod
  fun readUtf8(path: String, promise: Promise) {
    try {
      val file = File(path)
      if (!file.exists()) {
        promise.reject("E_MISSING", "File not found")
        return
      }
      promise.resolve(file.readText())
    } catch (e: Exception) {
      promise.reject("E_READ", e.message, e)
    }
  }

  /**
   * Ensure per-page plain text is cached under books/{id}-pdf-text/.
   * Returns page count only — never ships full OCR text over the bridge
   * (that OOMs the ~192MB phone heap for Armies of Middle-earth).
   *
   * Singleton-locked; large PDFs use PdfBox temp-file memory.
   */
  @ReactMethod
  fun preparePdfTextCache(bookId: String, promise: Promise) {
    Thread {
          try {
            val pageCount =
                synchronized(pdfExtractLock) { preparePdfTextCacheLocked(bookId) }
            promise.resolve(pageCount)
          } catch (e: OutOfMemoryError) {
            System.gc()
            promise.reject("E_PDF_OOM", "PDF text extract ran out of memory", e)
          } catch (e: Exception) {
            val code =
                when (e.message?.substringBefore(':')) {
                  "E_MISSING" -> "E_MISSING"
                  "E_PDF_TOO_LARGE" -> "E_PDF_TOO_LARGE"
                  else -> "E_PDF_TEXT"
                }
            promise.reject(code, e.message, e)
          }
        }
        .start()
  }

  /** Read one cached page (1-based). Empty string if missing. */
  @ReactMethod
  fun readPdfCachedPage(bookId: String, page: Int, promise: Promise) {
    try {
      val file = File(booksDir(), "$bookId-pdf-text/%04d.txt".format(page))
      if (!file.exists()) {
        promise.resolve("")
        return
      }
      promise.resolve(file.readText())
    } catch (e: Exception) {
      promise.reject("E_READ", e.message, e)
    }
  }

  /**
   * Small PDFs only: return all page texts (legacy). Large files reject — use
   * [preparePdfTextCache] + [readPdfCachedPage] instead.
   */
  @ReactMethod
  fun extractPdfPageTexts(bookId: String, promise: Promise) {
    Thread {
          try {
            val pdf = File(booksDir(), "$bookId.pdf")
            if (!pdf.exists()) {
              promise.reject("E_MISSING", "PDF not imported")
              return@Thread
            }
            if (pdf.length() > 40L * 1024L * 1024L) {
              promise.reject(
                  "E_PDF_TOO_LARGE",
                  "PDF too large for bulk extract; use preparePdfTextCache",
              )
              return@Thread
            }
            val pageCount =
                synchronized(pdfExtractLock) { preparePdfTextCacheLocked(bookId) }
            val pagesOut = Arguments.createArray()
            val cacheDir = File(booksDir(), "$bookId-pdf-text")
            for (i in 1..pageCount) {
              val f = File(cacheDir, "%04d.txt".format(i))
              pagesOut.pushString(if (f.exists()) f.readText() else "")
            }
            promise.resolve(pagesOut)
          } catch (e: OutOfMemoryError) {
            System.gc()
            promise.reject("E_PDF_OOM", "PDF text extract ran out of memory", e)
          } catch (e: Exception) {
            promise.reject("E_PDF_TEXT", e.message, e)
          }
        }
        .start()
  }

  private fun preparePdfTextCacheLocked(bookId: String): Int {
    val pdf = File(booksDir(), "$bookId.pdf")
    if (!pdf.exists()) {
      throw IllegalStateException("E_MISSING: PDF not imported")
    }
    if (pdf.length() > 300L * 1024L * 1024L) {
      throw IllegalStateException(
          "E_PDF_TOO_LARGE: PDF too large for on-device text extract (${pdf.length()} bytes)",
      )
    }
    val cacheDir = File(booksDir(), "$bookId-pdf-text")
    val marker = File(cacheDir, ".done")
    if (marker.exists() && cacheDir.isDirectory) {
      val count =
          cacheDir.listFiles { f -> f.isFile && f.name.endsWith(".txt") }?.size
              ?: 0
      if (count > 0) {
        return count
      }
    }
    deleteRecursively(cacheDir)
    cacheDir.mkdirs()
    com.tom_roush.pdfbox.android.PDFBoxResourceLoader.init(reactContext)
    val mem =
        com.tom_roush.pdfbox.io.MemoryUsageSetting.setupTempFileOnly().setTempDir(
            reactContext.cacheDir,
        )
    var pageCount = 0
    com.tom_roush.pdfbox.pdmodel.PDDocument.load(pdf, mem).use { doc ->
      pageCount = doc.numberOfPages
      val stripper = com.tom_roush.pdfbox.text.PDFTextStripper()
      for (i in 1..pageCount) {
        stripper.startPage = i
        stripper.endPage = i
        val text = stripper.getText(doc) ?: ""
        File(cacheDir, "%04d.txt".format(i)).writeText(text)
      }
    }
    marker.writeText(pageCount.toString())
    System.gc()
    return pageCount
  }

  private fun unpackedDir(bookId: String): File = File(booksDir(), "$bookId-unpacked")

  private fun deleteRecursively(file: File) {
    if (!file.exists()) {
      return
    }
    file.deleteRecursively()
  }

  private fun unzip(zipFile: File, destDir: File) {
    java.util.zip.ZipFile(zipFile).use { zip ->
      val entries = zip.entries()
      while (entries.hasMoreElements()) {
        val entry = entries.nextElement()
        val out = File(destDir, entry.name)
        if (entry.isDirectory) {
          out.mkdirs()
          continue
        }
        out.parentFile?.mkdirs()
        zip.getInputStream(entry).use { input ->
          FileOutputStream(out).use { output -> input.copyTo(output) }
        }
      }
    }
  }

  companion object {
    const val NAME = "BookDocuments"
    private const val REQUEST_PICK_PDF = 9911

    /** One PdfBox extract at a time across the process. */
    private val pdfExtractLock = Any()
  }
}
