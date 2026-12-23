package social.nagi.android

import android.content.Intent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts.PickMultipleVisualMedia
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowRight
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import me.saket.telephoto.zoomable.rememberZoomablePeekOverlayState
import me.saket.telephoto.zoomable.zoomablePeekOverlay
import sh.calvin.reorderable.ReorderableItem
import sh.calvin.reorderable.rememberReorderableLazyListState
import social.nagi.api.models.PostView
import social.nagi.api.models.SetLikeRequest

fun localDate(timestamp: String): String = runCatching {
    Instant.parse(timestamp).atZone(ZoneId.systemDefault()).format(DateTimeFormatter.ofLocalizedDate(FormatStyle.LONG))
}.getOrDefault("")

@Composable
fun Feed(app: NagiModel) {
    Load(app, {
        app.refreshBadge()
        app.api.posts.listFeed().result().posts
    }) { posts ->
        LazyColumn(Modifier.fillMaxSize()) {
            if (posts.isEmpty()) item {
                Empty(Icons.Outlined.Collections, "Your feed is empty", "Follow friends or share your first photo to see posts here.") {
                    Button(onClick = { app.tab(Page.Search) }) { Text("Find people") }
                }
            }
            items(posts, key = { it.id }) { Post(app, it) }
        }
    }
}

@Composable
fun PostDetail(app: NagiModel, id: String) {
    Load(app, { app.api.posts.getPost(id).result() }) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) { Post(app, it) }
    }
}

@Composable
fun Post(app: NagiModel, post: PostView) {
    val colors = MaterialTheme.colorScheme
    val owner = app.viewer?.id == post.user.id
    var menu by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf(false) }
    var sharing by remember { mutableStateOf(false) }
    var heart by remember { mutableStateOf(false) }
    val pager = rememberPagerState { post.images.size }
    fun like(value: Boolean) {
        if (post.liked == value) return
        app.act {
            app.api.posts.setPostLike(post.id, SetLikeRequest(value)).result()
            app.changed()
        }
    }
    LaunchedEffect(heart) {
        if (heart) {
            delay(630)
            heart = false
        }
    }
    Column(Modifier.fillMaxWidth().padding(bottom = 14.dp)) {
        Row(Modifier.padding(start = 16.dp, end = 6.dp).heightIn(min = 62.dp),
            verticalAlignment = Alignment.CenterVertically) {
            UserLabel(app, post.user, Modifier.weight(1f), post.location)
            if (owner) Box {
                IconButton(onClick = { menu = true }) { Icon(Icons.Outlined.MoreHoriz, "Post options") }
                DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                    DropdownMenuItem(text = { Text("Share link") }, onClick = { menu = false; sharing = true })
                    DropdownMenuItem(text = { Text("Delete post", color = colors.error) },
                        onClick = { menu = false; deleting = true })
                }
            }
        }
        val ratio = post.images.minOfOrNull {
            if (it.width > 0 && it.height > 0) it.width.toFloat() / it.height else 1f
        } ?: 1f
        Box(Modifier.fillMaxWidth().aspectRatio(ratio.coerceIn(.35f, 4f)).background(colors.surfaceVariant)) {
            HorizontalPager(pager, Modifier.fillMaxSize()) { index ->
                AsyncImage(app.api.media(post.images[index].key), "Photo ${index + 1} by ${post.user.username}",
                    Modifier.fillMaxSize().zoomablePeekOverlay(rememberZoomablePeekOverlayState()).pointerInput(post.liked) {
                        detectTapGestures(onDoubleTap = {
                            heart = true
                            like(true)
                        })
                    }, contentScale = ContentScale.Fit)
            }
            androidx.compose.animation.AnimatedVisibility(heart, Modifier.align(Alignment.Center), scaleIn() + fadeIn(), fadeOut()) {
                Icon(Icons.Filled.Favorite, null, Modifier.size(88.dp), tint = Color.White)
            }
            if (post.images.size > 1) {
                Text("${pager.currentPage + 1} / ${post.images.size}",
                    Modifier.align(Alignment.TopEnd).padding(12.dp).background(Color.Black.copy(alpha = .55f), CircleShape)
                        .padding(horizontal = 10.dp, vertical = 3.dp),
                    color = Color.White, style = MaterialTheme.typography.labelMedium)
            }
        }
        Row(Modifier.fillMaxWidth().padding(start = 5.dp, end = 16.dp),
            verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = { like(!post.liked) }, enabled = !app.busy) {
                if (post.liked) Icon(Icons.Filled.Favorite, "Unlike", Modifier.size(27.dp), tint = Color(0xFFE5484D))
                else Icon(Icons.Outlined.FavoriteBorder, "Like", Modifier.size(27.dp))
            }
            if (owner) IconButton(onClick = { sharing = true }) { Icon(Icons.Outlined.Share, "Share post") }
            Spacer(Modifier.weight(1f))
            if (post.images.size > 1) repeat(post.images.size) { i ->
                Spacer(Modifier.padding(start = 5.dp).size(6.dp)
                    .background(if (i == pager.currentPage) colors.primary else colors.onSurface.copy(alpha = .22f), CircleShape))
            }
        }
        if (post.caption.isNotEmpty()) Text(post.caption, Modifier.padding(horizontal = 16.dp))
        Text(localDate(post.createdAt), Modifier.padding(start = 16.dp, top = 4.dp, bottom = 22.dp),
            color = colors.onSurfaceVariant, fontSize = 13.sp)
        HorizontalDivider(Modifier.padding(horizontal = 16.dp), color = colors.onSurface.copy(alpha = .1f))
    }
    if (sharing) SharePost(app, post) { sharing = false }
    if (deleting) AlertDialog(
        onDismissRequest = { deleting = false },
        title = { Text("Delete this post?") },
        text = { Text("This permanently deletes the post and its photos.") },
        dismissButton = { TextButton(onClick = { deleting = false }) { Text("Cancel") } },
        confirmButton = {
            TextButton(enabled = !app.busy, onClick = {
                deleting = false
                app.act {
                    app.api.posts.deletePost(post.id).result()
                    if (app.stack.last() == Screen(Page.Post, post.id)) app.back()
                    app.changed()
                }
            }) { Text("Delete post", color = colors.error) }
        }
    )
}

@Composable
private fun SharePost(app: NagiModel, post: PostView, dismiss: () -> Unit) {
    val context = LocalContext.current
    val active = post.shareToken != null
    AlertDialog(
        onDismissRequest = dismiss,
        title = { Text("Share post") },
        text = {
            Column {
                Text("Anyone with the link can see this post, even if your account is private.")
                if (active) TextButton(enabled = !app.busy, onClick = {
                    app.act {
                        app.api.posts.disablePostSharing(post.id).result()
                        dismiss()
                        app.changed()
                    }
                }) { Text("Disable link", color = MaterialTheme.colorScheme.error) }
            }
        },
        dismissButton = { TextButton(onClick = dismiss) { Text("Cancel") } },
        confirmButton = {
            TextButton(enabled = !app.busy, onClick = {
                app.act {
                    val link = post.shareToken?.let { "${app.api.server}/s/$it" }
                        ?: app.api.posts.enablePostSharing(post.id).result().shareUrl
                    dismiss()
                    app.changed()
                    val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, link)
                    context.startActivity(Intent.createChooser(send, "Share post"))
                }
            }) { Text(if (active) "Share link" else "Create link") }
        }
    )
}

@Composable
fun CreatePost(app: NagiModel) {
    val draft = app.draft
    val picker = rememberLauncherForActivityResult(PickMultipleVisualMedia(10)) { selected ->
        if (selected.isNotEmpty()) {
            val photos = (app.draft.photos + selected).distinct()
            if (photos.size > 10) app.notice = "You can share up to 10 photos."
            app.draft = app.draft.copy(photos = photos.take(10))
        }
    }
    fun pick() = picker.launch(PickVisualMediaRequest(PickVisualMedia.ImageOnly))
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally) {
        if (draft.photos.isEmpty()) {
            Empty(Icons.Outlined.AddPhotoAlternate, "Choose photos", "Share up to 10 photos in one post.") {
                Button(onClick = ::pick) { Text("Choose photos") }
            }
        } else {
            PhotoStrip(app)
            if (draft.photos.size < 10) TextButton(enabled = !app.busy, onClick = ::pick) {
                Text("Add photos (${draft.photos.size}/10)")
            }
        }
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            OutlinedTextField(draft.caption, { app.draft = draft.copy(caption = it.take(2200)) },
                Modifier.fillMaxWidth(), enabled = !app.busy, label = { Text("Caption") }, minLines = 3)
            OutlinedTextField(draft.location, { app.draft = draft.copy(location = it.take(100)) },
                Modifier.fillMaxWidth(), enabled = !app.busy, label = { Text("Location") }, singleLine = true)
        }
    }
}

@Composable
private fun PhotoStrip(app: NagiModel) {
    val photos = app.draft.photos
    val multiple = photos.size > 1
    val list = rememberLazyListState()
    val scope = rememberCoroutineScope()
    val reorder = rememberReorderableLazyListState(list) { from, to ->
        app.movePhoto(from.index, to.index)
    }
    fun move(index: Int, target: Int) {
        app.movePhoto(index, target)
        scope.launch { list.animateScrollToItem(minOf(index, target)) }
    }
    if (multiple) {
        Text("Touch and hold a photo to reorder", Modifier.padding(top = 8.dp),
            style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    BoxWithConstraints(Modifier.fillMaxWidth()) {
        val size = if (multiple) ((maxWidth - 44.dp) / 2).coerceIn(148.dp, 222.dp) else 222.dp
        LazyRow(state = list, contentPadding = PaddingValues(16.dp, 12.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            itemsIndexed(photos, key = { _, uri -> uri }) { index, uri ->
                ReorderableItem(reorder, key = uri) { dragging ->
                    val shape = RoundedCornerShape(12.dp)
                    Column(Modifier.width(size).shadow(if (dragging) 8.dp else 0.dp, shape)
                        .clip(shape).background(MaterialTheme.colorScheme.surfaceVariant)) {
                        Box(Modifier.size(size).longPressDraggableHandle(enabled = multiple && !app.busy)) {
                            AsyncImage(uri, "Photo ${index + 1}", Modifier.fillMaxSize(), contentScale = ContentScale.Fit)
                            IconButton(enabled = !app.busy, onClick = {
                                app.draft = app.draft.copy(photos = app.draft.photos - uri)
                            }, modifier = Modifier.align(Alignment.TopEnd)) {
                                Icon(Icons.Outlined.Close, "Remove photo ${index + 1}",
                                    Modifier.background(Color.Black.copy(alpha = .6f), CircleShape).padding(5.dp).size(18.dp),
                                    tint = Color.White)
                            }
                        }
                        if (multiple) Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically) {
                            IconButton(enabled = !app.busy && index > 0, onClick = { move(index, index - 1) }) {
                                Icon(Icons.AutoMirrored.Outlined.KeyboardArrowLeft, "Move photo ${index + 1} earlier")
                            }
                            Text("${index + 1} / ${photos.size}", style = MaterialTheme.typography.labelMedium)
                            IconButton(enabled = !app.busy && index < photos.lastIndex, onClick = { move(index, index + 1) }) {
                                Icon(Icons.AutoMirrored.Outlined.KeyboardArrowRight, "Move photo ${index + 1} later")
                            }
                        }
                    }
                }
            }
        }
    }
}
