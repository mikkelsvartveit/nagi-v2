package social.nagi.android

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import kotlinx.coroutines.delay
import social.nagi.api.models.*

@Composable
fun UserLabel(app: NagiModel, user: UserSummary, modifier: Modifier = Modifier, subtitle: String = user.name) {
    Row(modifier.clickable {
        if (user.id == app.viewer?.id) app.open(Page.Profile)
        else app.open(Page.Person, user.username)
    }.heightIn(min = 50.dp), verticalAlignment = Alignment.CenterVertically) {
        Avatar(app, user, 39.dp)
        Column(Modifier.padding(horizontal = 11.dp)) {
            Text(user.username, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold,
                maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (subtitle.isNotBlank()) Text(subtitle, style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
fun FollowButton(app: NagiModel, user: UserSummary, accepted: Boolean?) {
    if (app.viewer?.id == user.id) return
    if (accepted == null) {
        Button(enabled = !app.busy, onClick = {
            app.act {
                app.api.users.followUser(user.id).result()
                app.changed()
            }
        }) { Text("Follow") }
    } else {
        var confirm by remember { mutableStateOf(false) }
        val action = if (accepted) "Unfollow" else "Cancel request"
        OutlinedButton(enabled = !app.busy, onClick = { confirm = true }) {
            Text(if (accepted) "Following" else "Requested")
        }
        if (confirm) AlertDialog(
            onDismissRequest = { confirm = false },
            title = { Text(if (accepted) "Unfollow ${user.username}?" else "Cancel your request to ${user.username}?") },
            confirmButton = {
                TextButton(onClick = {
                    confirm = false
                    app.act {
                        app.api.users.unfollowUser(user.id).result()
                        app.changed()
                    }
                }) { Text(action) }
            },
            dismissButton = { TextButton(onClick = { confirm = false }) { Text("Go back") } }
        )
    }
}

@Composable
fun Search(app: NagiModel) {
    val focus = LocalFocusManager.current
    val query = app.query.trim()
    OutlinedTextField(app.query, { app.query = it.take(50) }, Modifier.fillMaxWidth().padding(16.dp, 8.dp),
        shape = RoundedCornerShape(20.dp), singleLine = true, placeholder = { Text("Name or username") },
        leadingIcon = { Icon(Icons.Outlined.Search, null) },
        trailingIcon = {
            if (app.query.isNotEmpty()) IconButton(onClick = { app.query = "" }) { Icon(Icons.Outlined.Close, "Clear") }
        },
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
        keyboardActions = KeyboardActions(onSearch = { focus.clearFocus() }))
    if (query.isEmpty()) {
        Empty(Icons.Outlined.PeopleOutline, "Find people", "Search for friends by name or username.")
    } else key(query) {
        Load(app, { delay(250); app.api.users.searchUsers(query).result().users }) { users ->
            LazyColumn(Modifier.fillMaxSize()) {
                if (users.isEmpty()) item { Empty(Icons.Outlined.SearchOff, "No results", "Try a different name.") }
                items(users, key = { it.id }) { UserLabel(app, it, Modifier.fillMaxWidth().padding(16.dp, 6.dp)) }
            }
        }
    }
}

private fun followState(id: String, following: List<String>, pending: List<String>): Boolean? = when (id) {
    in following -> true
    in pending -> false
    else -> null
}

@Composable
fun People(app: NagiModel, page: Page) {
    Load(app, {
        if (page == Page.Following) app.api.profile.listFollowing().result().following.map { it to true }
        else with(app.api.profile.listFollowers().result()) {
            followers.map { it to followState(it.id, followingIds, pendingFollowingIds) }
        }
    }) { people ->
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(horizontal = 16.dp)) {
            if (people.isEmpty()) item {
                Empty(Icons.Outlined.PeopleOutline, "No one here yet",
                    if (page == Page.Following) "People you follow appear here." else "Your followers appear here.")
            }
            items(people, key = { it.first.id }) { (user, accepted) ->
                Row(Modifier.padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    UserLabel(app, user, Modifier.weight(1f))
                    FollowButton(app, user, accepted)
                }
            }
        }
    }
}

private data class Event(val user: UserSummary, val time: String, val post: ActivityLikePost? = null)

@Composable
fun ActivityFeed(app: NagiModel) {
    Load(app, {
        val activity = app.api.activity.getActivity().result()
        val likes = activity.recentLikes.filterNot { it.read }.map { it.id }
        val follows = activity.recentFollows.filterNot { it.read }.map { it.id }
        if (likes.isNotEmpty() || follows.isNotEmpty()) {
            app.api.activity.markActivityRead(MarkActivityReadRequest(likes, follows)).result()
        }
        app.refreshBadge()
        activity
    }) { activity ->
        val events = remember(activity) {
            (activity.recentFollows.map { Event(it.user, it.createdAt) } +
                activity.recentLikes.map { Event(it.user, it.createdAt, it.post) }).sortedByDescending { it.time }
        }
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(horizontal = 16.dp)) {
            if (activity.pendingRequests.isNotEmpty()) {
                item { Section("Follow requests") }
                items(activity.pendingRequests, key = { it.id }) { request ->
                    Row(Modifier.padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        UserLabel(app, request.user, Modifier.weight(1f))
                        Button(enabled = !app.busy, onClick = {
                            app.act {
                                app.api.activity.acceptFollowRequest(request.id).result()
                                app.changed()
                            }
                        }) { Text("Accept") }
                        IconButton(enabled = !app.busy, onClick = {
                            app.act {
                                app.api.activity.declineFollowRequest(request.id).result()
                                app.changed()
                            }
                        }) { Icon(Icons.Outlined.Close, "Decline") }
                    }
                }
            }
            if (events.isNotEmpty()) item { Section("Recent") }
            items(events) { event ->
                Row(Modifier.padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    val action = if (event.post == null) "Started following you" else "Liked your post"
                    UserLabel(app, event.user, Modifier.weight(1f), "$action\n${localDate(event.time)}")
                    if (event.post != null) {
                        event.post.images.firstOrNull()?.let {
                            AsyncImage(app.api.media(it.key, true), "View post",
                                Modifier.size(54.dp).clip(RoundedCornerShape(6.dp)).clickable { app.open(Page.Post, event.post.id) })
                        }
                    } else FollowButton(app, event.user,
                        followState(event.user.id, activity.followingIds, activity.pendingFollowingIds))
                }
            }
            if (events.isEmpty() && activity.pendingRequests.isEmpty()) item {
                Empty(Icons.Outlined.NotificationsNone, "No activity yet", "Follow requests, new followers and likes appear here.")
            }
        }
    }
}

@Composable
private fun Section(title: String) {
    Text(title, Modifier.padding(vertical = 12.dp), style = MaterialTheme.typography.titleMedium)
}
