package social.nagi.android

import android.app.Application
import android.net.Uri
import androidx.compose.runtime.*
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.navigation3.runtime.NavKey
import java.io.IOException
import kotlinx.coroutines.*
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import social.nagi.api.models.*

enum class Page(val title: String) {
    Feed("Nagi"), Search("Search"), Create("New post"), Activity("Activity"), Profile("Profile"),
    Person(""), Post("Post"), Settings("Settings"), Followers("Followers"), Following("Following")
}

@Serializable
data class Screen(val page: Page, val id: String = "") : NavKey

data class Draft(val photos: List<Uri> = emptyList(), val caption: String = "", val location: String = "")

class NagiModel(application: Application) : AndroidViewModel(application) {
    private val store = SessionStore(application)
    var theme by mutableStateOf(store.theme)
        private set
    var api by mutableStateOf(NagiApi(store.server))
        private set
    var viewer by mutableStateOf<UserSummary?>(null)
        private set
    var badge by mutableIntStateOf(0)
        private set
    var restoring by mutableStateOf(true)
    var restoreError by mutableStateOf<String?>(null)
    var busy by mutableStateOf(false)
        private set
    var notice by mutableStateOf<String?>(null)
    var revision by mutableIntStateOf(0)
        private set
    val stack = mutableStateListOf(Screen(Page.Feed))
    var query by mutableStateOf("")
    var draft by mutableStateOf(Draft())
    val resolver get() = getApplication<Application>().contentResolver

    init { restore() }

    fun open(page: Page, id: String = "") {
        val next = Screen(page, id)
        val index = stack.indexOf(next)
        if (index < 0) stack.add(next) else stack.removeRange(index + 1, stack.size)
    }

    fun tab(page: Page) {
        stack.clear()
        stack.add(Screen(Page.Feed))
        if (page != Page.Feed) stack.add(Screen(page))
    }

    fun back() {
        if (stack.size > 1) stack.removeAt(stack.lastIndex)
    }

    fun restore() {
        restoring = true
        restoreError = null
        viewModelScope.launch {
            try {
                val token = withContext(Dispatchers.IO) { store.read() } ?: return@launch
                replaceApi(store.server, token)
                refreshViewer()
            } catch (e: Exception) {
                if (e is ApiError && e.status == 401) signOutLocally()
                else restoreError = errorText(e)
            } finally {
                restoring = false
            }
        }
    }

    private suspend fun refreshViewer() {
        val client = api
        val response = client.auth.getViewer().result()
        if (api === client) {
            viewer = response.user
            badge = response.badgeCount
        }
    }

    fun refreshBadge() {
        val client = api
        viewModelScope.launch {
            try {
                refreshViewer()
            } catch (e: ApiError) {
                if (client === api && e.status == 401) notice = errorText(e)
            } catch (_: IOException) {
                // The active screen handles network errors.
            } catch (_: SerializationException) {
                notice = "Couldn’t read your account information."
            }
        }
    }

    fun changeTheme(value: Theme) {
        theme = value
        store.theme = value
    }

    fun changeServer(url: String) {
        store.save(url, null)
        replaceApi(url)
    }

    private fun replaceApi(server: String, token: String? = null) {
        api.close()
        api = NagiApi(server, token)
    }

    suspend fun signIn(session: AuthSessionResponse) {
        val token = requireNotNull(session.token)
        withContext(Dispatchers.IO) { store.save(api.server, token) }
        replaceApi(api.server, token)
        viewer = session.user
    }

    fun signOutLocally() {
        viewer = null
        restoreError = null
        badge = 0
        draft = Draft()
        query = ""
        tab(Page.Feed)
        changeServer(api.server)
    }

    fun signOut() = act {
        try {
            api.auth.signOut().result()
        } finally {
            signOutLocally()
        }
    }

    fun errorText(error: Exception): String {
        if (error is CancellationException) throw error
        if (error is ApiError && error.status == 401 && viewer != null) {
            signOutLocally()
            return "Your session expired. Sign in again."
        }
        return when (error) {
            is ApiError -> error.message.orEmpty()
            is IOException -> "Couldn’t reach Nagi. Check your connection and server address."
            is SecurityException -> "Select the photo again to give Nagi access."
            else -> "Couldn’t complete the request. Please try again."
        }
    }

    fun act(block: suspend () -> Unit) {
        if (busy) return
        busy = true
        viewModelScope.launch {
            try {
                block()
            } catch (e: Exception) {
                notice = errorText(e)
            } finally {
                busy = false
            }
        }
    }

    fun changed() { revision++ }

    fun movePhoto(from: Int, to: Int) {
        val photos = draft.photos
        if (busy || from == to || from !in photos.indices || to !in photos.indices) return
        draft = draft.copy(photos = photos.toMutableList().apply { add(to, removeAt(from)) })
    }

    fun publish() {
        val post = draft
        act {
            api.upload(resolver, post.photos, caption = post.caption, location = post.location)
            draft = Draft()
            changed()
            tab(Page.Feed)
        }
    }

    override fun onCleared() { api.close() }
}
