package social.nagi.android

import android.content.ContentResolver
import android.net.Uri
import io.ktor.client.HttpClient
import io.ktor.client.HttpClientConfig
import io.ktor.client.engine.okhttp.OkHttp
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.plugins.defaultRequest
import io.ktor.client.request.bearerAuth
import io.ktor.client.request.header
import io.ktor.client.request.forms.InputProvider
import io.ktor.client.request.forms.formData
import io.ktor.client.request.forms.submitFormWithBinaryData
import io.ktor.client.statement.HttpResponse
import io.ktor.client.statement.bodyAsText
import io.ktor.http.Headers
import io.ktor.http.HttpHeaders
import io.ktor.http.isSuccess
import io.ktor.serialization.kotlinx.json.json
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.io.asSource
import kotlinx.io.buffered
import kotlinx.serialization.json.Json
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import social.nagi.api.apis.*
import social.nagi.api.infrastructure.HttpResponse as ApiResponse
import social.nagi.api.models.ErrorResponse

fun serverAddress(input: String): String? {
    val text = input.trim()
    val url = (if ("://" in text) text else "https://$text").toHttpUrlOrNull() ?: return null
    if (!url.isHttps && !(BuildConfig.DEBUG && url.host == "localhost")) return null
    if (url.username.isNotEmpty() || url.password.isNotEmpty() || url.query != null ||
        url.fragment != null || url.encodedPath != "/") return null
    return url.toString().removeSuffix("/")
}

class ApiError(val status: Int, message: String) : Exception(message)

private val format = Json { ignoreUnknownKeys = true }

private suspend fun HttpResponse.checkStatus() {
    if (status.isSuccess()) return
    val text = bodyAsText()
    val message = runCatching { format.decodeFromString<ErrorResponse>(text).error }.getOrNull()
    throw ApiError(status.value, message ?: when (status.value) {
        413 -> "The upload is too large for this server. Try smaller photos."
        else -> "The server returned an error (${status.value})."
    })
}

suspend fun <T : Any> ApiResponse<T>.result(): T {
    response.checkStatus()
    return body()
}

class NagiApi(val server: String, private val token: String? = null) {
    private val engine = OkHttp.create()
    private val config: HttpClientConfig<*>.() -> Unit = {
        followRedirects = false
        // SvelteKit checks the origin of multipart uploads and bodyless DELETE requests.
        defaultRequest { header(HttpHeaders.Origin, server) }
        install(ContentNegotiation) { json(format) }
    }
    val auth = AuthApi(server, engine, config)
    val posts = PostsApi(server, engine, config)
    val users = UsersApi(server, engine, config)
    val profile = ProfileApi(server, engine, config)
    val activity = ActivityApi(server, engine, config)
    private val uploads = HttpClient(engine, config)

    init {
        if (token != null) {
            listOf(auth, posts, users, profile, activity).forEach { it.setBearerToken(token) }
        }
    }

    fun close() {
        uploads.close()
        engine.close()
    }

    fun media(key: String, thumb: Boolean = false) = "$server/media/$key" + if (thumb) "-thumb" else ""

    suspend fun upload(
        resolver: ContentResolver,
        images: List<Uri>,
        avatar: Boolean = false,
        caption: String = "",
        location: String = ""
    ) = withContext(Dispatchers.IO) {
        val path = if (avatar) "avatar" else "posts"
        val parts = formData {
            if (!avatar) {
                append("caption", caption.trim())
                append("location", location.trim())
            }
            images.forEachIndexed { index, uri ->
                val mime = resolver.getType(uri)?.takeIf { it.startsWith("image/") }
                    ?: throw ApiError(400, "Select an image file.")
                val size = resolver.openAssetFileDescriptor(uri, "r")?.use { it.length }?.takeIf { it >= 0 }
                if (size != null && size > 15 * 1024 * 1024) {
                    throw ApiError(400, "Photo ${index + 1} is larger than 15 MB.")
                }
                val source = InputProvider(size) {
                    requireNotNull(resolver.openInputStream(uri)).asSource().buffered()
                }
                append(if (avatar) "avatar" else "images", source, Headers.build {
                    append(HttpHeaders.ContentType, mime)
                    append(HttpHeaders.ContentDisposition, "filename=\"photo-$index\"")
                })
            }
        }
        uploads.submitFormWithBinaryData("$server/api/$path", parts) {
            bearerAuth(requireNotNull(token))
        }.checkStatus()
    }
}
