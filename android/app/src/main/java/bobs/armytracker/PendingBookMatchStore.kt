package bobs.armytracker

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * Durable queue for PDF viewer → JS match actions.
 * Events can be dropped while [PdfViewerActivity] is foregrounded; JS drains
 * this file on AppState resume (and via [BookDocumentsModule.pollPendingMatchActions]).
 */
object PendingBookMatchStore {
  private const val FILE_NAME = "pending-book-match-actions.json"

  fun enqueue(
      context: Context,
      action: String,
      characterName: String,
      bookId: String?,
      page: Int,
  ) {
    synchronized(this) {
      val file = file(context)
      val arr =
          if (file.exists()) {
            try {
              JSONArray(file.readText())
            } catch (_: Exception) {
              JSONArray()
            }
          } else {
            JSONArray()
          }
      arr.put(
          JSONObject().apply {
            put("action", action)
            put("characterName", characterName)
            if (!bookId.isNullOrBlank()) {
              put("bookId", bookId)
            }
            put("page", page)
          },
      )
      file.parentFile?.mkdirs()
      file.writeText(arr.toString())
    }
  }

  /** Returns queued actions and clears the file. */
  fun drain(context: Context): JSONArray {
    synchronized(this) {
      val file = file(context)
      if (!file.exists()) {
        return JSONArray()
      }
      val arr =
          try {
            JSONArray(file.readText())
          } catch (_: Exception) {
            JSONArray()
          }
      file.delete()
      return arr
    }
  }

  private fun file(context: Context): File =
      File(context.applicationContext.filesDir, FILE_NAME)
}
