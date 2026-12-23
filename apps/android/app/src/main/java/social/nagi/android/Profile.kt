package social.nagi.android

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import social.nagi.api.models.*

@Composable
fun MyProfile(app: NagiModel) {
    Load(app, { app.api.profile.getMyProfile().result() }) { profile ->
        Profile(app, profile.user, profile.posts, true) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                Count("Posts", profile.postCount)
                Count("Followers", profile.followersCount) { app.open(Page.Followers) }
                Count("Following", profile.followingCount) { app.open(Page.Following) }
            }
            OutlinedButton(onClick = { app.open(Page.Settings) }) { Text("Edit profile") }
        }
    }
}

@Composable
fun Person(app: NagiModel, username: String) {
    Load(app, { app.api.users.getUserProfile(username).result() }) { profile ->
        Profile(app, profile.profileUser, profile.posts, profile.canViewPosts) {
            FollowButton(app, profile.profileUser, profile.follow?.accepted)
        }
    }
}

@Composable
private fun Count(label: String, count: Int, click: (() -> Unit)? = null) {
    Column(Modifier.then(if (click == null) Modifier else Modifier.clickable(onClick = click)).padding(8.dp),
        horizontalAlignment = Alignment.CenterHorizontally) {
        Text(count.toString(), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        Text(label, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun Profile(
    app: NagiModel, user: UserSummary, posts: List<PostView>, canView: Boolean,
    actions: @Composable () -> Unit
) {
    var grid by rememberSaveable { mutableStateOf(true) }
    val colors = MaterialTheme.colorScheme
    LazyColumn(Modifier.fillMaxSize()) {
        item {
            Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp),
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(7.dp)) {
                Avatar(app, user, 84.dp)
                Text(user.name.ifBlank { user.username }, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Text("@${user.username}", color = colors.onSurfaceVariant)
                if (user.bio.isNotBlank()) Text(user.bio)
                actions()
            }
        }
        if (!canView) item {
            Empty(Icons.Outlined.Lock, "Private account", "Only approved followers can see these photos.")
        } else if (posts.isEmpty()) item {
            Empty(Icons.Outlined.PhotoCamera, "No posts yet",
                if (app.viewer?.id == user.id) "Photos you share appear here." else "There are no photos to show.")
        } else {
            item {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center) {
                    IconToggleButton(grid, { grid = true }) { Icon(Icons.Outlined.GridOn, "Grid") }
                    IconToggleButton(!grid, { grid = false }) { Icon(Icons.Outlined.ViewStream, "Stream") }
                }
            }
            if (grid) {
                items(posts.chunked(3)) { row ->
                    Row(Modifier.fillMaxWidth().padding(bottom = 2.dp), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                        repeat(3) { i ->
                            val post = row.getOrNull(i)
                            val cell = Modifier.weight(1f).aspectRatio(1f)
                            if (post == null) Spacer(cell)
                            else Box(cell.background(colors.surfaceVariant).clickable { app.open(Page.Post, post.id) }) {
                                post.images.firstOrNull()?.let {
                                    AsyncImage(app.api.media(it.key, true), post.caption.ifBlank { "Open post" },
                                        Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
                                }
                                if (post.images.size > 1) Icon(Icons.Outlined.Collections, "Multiple photos",
                                    Modifier.align(Alignment.TopEnd).padding(6.dp).size(18.dp), tint = Color.White)
                            }
                        }
                    }
                }
            } else items(posts, key = { it.id }) { Post(app, it) }
        }
    }
}

@Composable
fun Settings(app: NagiModel) {
    Load(app, { app.api.profile.getMyProfile().result() }) { profile ->
        val user = profile.user
        var name by rememberSaveable { mutableStateOf(user.name) }
        var bio by rememberSaveable { mutableStateOf(user.bio) }
        var public by rememberSaveable { mutableStateOf(user.isPublic) }
        var email by rememberSaveable { mutableStateOf(profile.emailNewPosts) }
        var signingOut by remember { mutableStateOf(false) }
        val picker = rememberLauncherForActivityResult(PickVisualMedia()) { uri ->
            if (uri != null) app.act {
                app.api.upload(app.resolver, listOf(uri), avatar = true)
                app.changed()
                app.refreshBadge()
            }
        }
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Avatar(app, user, 84.dp)
            TextButton(enabled = !app.busy, onClick = { picker.launch(PickVisualMediaRequest(PickVisualMedia.ImageOnly)) }) {
                Text("Change profile photo")
            }
            OutlinedTextField(name, { name = it.take(50) }, Modifier.fillMaxWidth(), singleLine = true,
                label = { Text("Display name") })
            OutlinedTextField(bio, { bio = it.take(300) }, Modifier.fillMaxWidth(), minLines = 2, label = { Text("Bio") })
            Preference("Public profile", "Anyone on Nagi can see your posts and follow you without approval.", public) { public = it }
            if (profile.emailEnabled) {
                Preference("New post emails", "Get an email when someone you follow posts.", email) { email = it }
            }
            Button(modifier = Modifier.fillMaxWidth(), enabled = !app.busy, onClick = {
                app.act {
                    app.api.profile.updateProfile(UpdateProfileRequest(name.trim(), bio.trim(), public,
                        if (profile.emailEnabled) email else null)).result()
                    if (app.stack.last().page == Page.Settings) app.back()
                    app.changed()
                    app.refreshBadge()
                }
            }) { Text("Save changes") }
            HorizontalDivider()
            Text("Appearance", Modifier.fillMaxWidth(), fontWeight = FontWeight.Medium)
            SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                Theme.entries.forEachIndexed { index, theme ->
                    SegmentedButton(
                        selected = app.theme == theme,
                        onClick = { app.changeTheme(theme) },
                        shape = SegmentedButtonDefaults.itemShape(index, Theme.entries.size)
                    ) { Text(theme.name) }
                }
            }
            HorizontalDivider()
            Text("@${user.username} on ${app.api.server.substringAfter("://")}", color = MaterialTheme.colorScheme.onSurfaceVariant)
            TextButton(enabled = !app.busy, onClick = { signingOut = true }) {
                Text("Sign out", color = MaterialTheme.colorScheme.error)
            }
        }
        if (signingOut) AlertDialog(onDismissRequest = { signingOut = false },
            title = { Text("Sign out of Nagi?") },
            dismissButton = { TextButton(onClick = { signingOut = false }) { Text("Cancel") } },
            confirmButton = { TextButton(onClick = { signingOut = false; app.signOut() }) { Text("Sign out") } })
    }
}

@Composable
private fun Preference(label: String, description: String, checked: Boolean, update: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f).padding(end = 16.dp)) {
            Text(label, fontWeight = FontWeight.Medium)
            Text(description, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
        }
        Switch(checked, update)
    }
}
