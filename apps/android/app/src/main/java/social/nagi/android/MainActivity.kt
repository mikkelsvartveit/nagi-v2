package social.nagi.android

import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.ui.NavDisplay
import coil.Coil
import coil.ImageLoader
import coil.compose.AsyncImage
import coil.decode.ImageDecoderDecoder
import social.nagi.api.models.UserSummary

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (Build.VERSION.SDK_INT >= 28) {
            Coil.setImageLoader { ImageLoader.Builder(applicationContext).components {
                add(ImageDecoderDecoder.Factory())
            }.build() }
        }
        setContent {
            val app: NagiModel = viewModel()
            val dark = when (app.theme) {
                Theme.System -> isSystemInDarkTheme()
                Theme.Light -> false
                Theme.Dark -> true
            }
            LaunchedEffect(dark) {
                WindowCompat.getInsetsController(window, window.decorView).apply {
                    isAppearanceLightStatusBars = !dark
                    isAppearanceLightNavigationBars = !dark
                }
            }
            val colors = if (dark) darkColorScheme(
                primary = Color(0xFF3FC0DC), onPrimary = Color(0xFF002F3C),
                background = Color(0xFF0E1519), surface = Color(0xFF0E1519),
                surfaceVariant = Color(0xFF203035), onSurfaceVariant = Color(0xFFB3C6CE)
            ) else lightColorScheme(
                primary = Color(0xFF087997), onPrimary = Color.White,
                background = Color.White, surface = Color.White,
                onSurface = Color(0xFF142128), onBackground = Color(0xFF142128),
                surfaceVariant = Color(0xFFEEF5F7), onSurfaceVariant = Color(0xFF546A73)
            )
            MaterialTheme(colorScheme = colors) { NagiApp(app) }
        }
    }
}

@Composable
private fun NagiApp(app: NagiModel) {
    val snack = remember { SnackbarHostState() }
    val notice = app.notice
    LaunchedEffect(notice) {
        if (notice != null) {
            snack.showSnackbar(notice)
            app.notice = null
        }
    }
    val signedIn = app.viewer != null
    val screen = app.stack.last()
    Scaffold(
        modifier = Modifier.imePadding(),
        containerColor = if (signedIn) MaterialTheme.colorScheme.surface else MaterialTheme.colorScheme.surfaceVariant,
        snackbarHost = { SnackbarHost(snack) },
        bottomBar = { if (signedIn && screen.page in tabs) TabBar(app, screen.page) }
    ) { padding ->
        Box(Modifier.padding(padding).fillMaxSize(), contentAlignment = Alignment.TopCenter) {
            when {
                app.restoring -> Loading()
                app.restoreError != null -> Empty(Icons.Outlined.CloudOff, "Couldn’t sign in", app.restoreError!!) {
                    Button(onClick = app::restore) { Text("Try again") }
                    TextButton(onClick = app::signOutLocally) { Text("Sign out") }
                }
                !signedIn -> Auth(app)
                else -> {
                    LifecycleResumeEffect(app.api) {
                        app.refreshBadge()
                        onPauseOrDispose { }
                    }
                    NavDisplay(
                        backStack = app.stack,
                        onBack = app::back,
                        modifier = Modifier.widthIn(max = 650.dp).fillMaxSize(),
                        entryProvider = { route ->
                            NavEntry(route) {
                                Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.surface)) {
                                    Header(app, route)
                                    when (route.page) {
                                        Page.Feed -> Feed(app)
                                        Page.Create -> CreatePost(app)
                                        Page.Search -> Search(app)
                                        Page.Profile -> MyProfile(app)
                                        Page.Person -> Person(app, route.id)
                                        Page.Activity -> ActivityFeed(app)
                                        Page.Post -> PostDetail(app, route.id)
                                        Page.Settings -> Settings(app)
                                        Page.Followers, Page.Following -> People(app, route.page)
                                    }
                                }
                            }
                        }
                    )
                }
            }
            if (app.busy) LinearProgressIndicator(Modifier.fillMaxWidth().height(2.dp))
        }
    }
}

private val tabs = linkedMapOf(
    Page.Feed to Icons.Outlined.Home,
    Page.Search to Icons.Outlined.Search,
    Page.Create to Icons.Outlined.AddBox,
    Page.Activity to Icons.Outlined.Notifications,
    Page.Profile to Icons.Outlined.AccountCircle
)

@Composable
private fun TabBar(app: NagiModel, current: Page) {
    val colors = MaterialTheme.colorScheme
    Column(Modifier.navigationBarsPadding()) {
        HorizontalDivider(color = colors.onSurface.copy(alpha = .1f))
        Row(Modifier.fillMaxWidth().height(64.dp), verticalAlignment = Alignment.CenterVertically) {
            tabs.forEach { (page, icon) ->
                val selected = current == page
                val label = if (page == Page.Feed) "Feed" else page.title
                NavigationBarItem(
                    selected = selected,
                    onClick = { if (!app.busy && !selected) app.tab(page) },
                    icon = {
                        BadgedBox(badge = {
                            if (page == Page.Activity && app.badge > 0) Badge { Text(app.badge.toString()) }
                        }) { Icon(icon, label, Modifier.size(27.dp)) }
                    },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = colors.primary,
                        indicatorColor = colors.primary.copy(alpha = .11f),
                        unselectedIconColor = colors.onSurfaceVariant
                    )
                )
            }
        }
    }
}

@Composable
private fun Header(app: NagiModel, screen: Screen) {
    Row(Modifier.fillMaxWidth().heightIn(min = 60.dp).padding(horizontal = 8.dp),
        verticalAlignment = Alignment.CenterVertically) {
        if (screen.page !in tabs) {
            IconButton(onClick = app::back) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back") }
        } else Spacer(Modifier.width(10.dp))
        if (screen.page == Page.Feed) {
            Logo(31.dp)
            Spacer(Modifier.width(9.dp))
        }
        Text(screen.page.title.ifBlank { screen.id }, Modifier.weight(1f),
            fontSize = 24.sp, fontWeight = FontWeight.Bold, letterSpacing = (-.6).sp)
        if (screen.page == Page.Feed || screen.page == Page.Profile) {
            IconButton(onClick = { app.open(Page.Settings) }) {
                Icon(Icons.Outlined.Settings, "Settings", tint = MaterialTheme.colorScheme.primary)
            }
        }
        if (screen.page == Page.Create) {
            Button(onClick = app::publish, enabled = app.draft.photos.isNotEmpty() && !app.busy) {
                Text(if (app.busy) "Posting…" else "Post")
            }
        }
    }
}

@Composable
fun Logo(size: Dp) {
    Image(painterResource(R.drawable.nagi), null, Modifier.size(size).clip(RoundedCornerShape(22)))
}

@Composable
fun Avatar(app: NagiModel, user: UserSummary, size: Dp = 42.dp) {
    val colors = MaterialTheme.colorScheme
    Box(Modifier.size(size).clip(CircleShape).background(colors.primary.copy(alpha = .12f)),
        contentAlignment = Alignment.Center) {
        val initials = user.name.ifBlank { user.username }.trim().split(Regex("\\s+"))
            .take(2).joinToString("") { it.take(1).uppercase() }
        Text(initials, color = colors.primary, fontWeight = FontWeight.SemiBold, fontSize = (size.value * .37f).sp)
        user.image?.let {
            AsyncImage(app.api.media(it), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        }
    }
}

@Composable
fun Loading() {
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        CircularProgressIndicator(Modifier.size(32.dp))
    }
}

@Composable
fun Empty(icon: ImageVector, title: String, text: String, actions: @Composable ColumnScope.() -> Unit = {}) {
    Column(Modifier.fillMaxWidth().padding(horizontal = 36.dp, vertical = 56.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Icon(icon, null, Modifier.size(48.dp), tint = MaterialTheme.colorScheme.primary)
        Text(title, style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center)
        Text(text, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
        actions()
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun <T : Any> Load(app: NagiModel, load: suspend () -> T, content: @Composable (T) -> Unit) {
    var data by remember { mutableStateOf<T?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var refresh by remember { mutableIntStateOf(0) }
    var loading by remember { mutableStateOf(false) }
    LaunchedEffect(refresh, app.revision) {
        error = null
        loading = true
        try {
            data = load()
        } catch (e: Exception) {
            if (data != null) app.notice = app.errorText(e) else error = app.errorText(e)
        } finally {
            loading = false
        }
    }
    PullToRefreshBox(loading && data != null, { refresh++ }, Modifier.fillMaxSize()) {
        val value = data
        when {
            value != null -> content(value)
            error != null -> Empty(Icons.Outlined.CloudOff, "Couldn’t load this page", error!!) {
                Button(onClick = { refresh++ }) { Text("Try again") }
            }
            else -> Loading()
        }
    }
}
