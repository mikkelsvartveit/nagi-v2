package social.nagi.android

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.*
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import social.nagi.api.infrastructure.ApiClient
import social.nagi.api.models.SignInRequest
import social.nagi.api.models.SignUpRequest

@Composable
fun Auth(app: NagiModel) {
    var registering by rememberSaveable { mutableStateOf(false) }
    var email by rememberSaveable { mutableStateOf("") }
    var name by rememberSaveable { mutableStateOf("") }
    var username by rememberSaveable { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var confirm by remember { mutableStateOf("") }
    var verify by rememberSaveable { mutableStateOf<String?>(null) }
    var serverDialog by rememberSaveable { mutableStateOf(false) }
    val focus = LocalFocusManager.current
    val colors = MaterialTheme.colorScheme
    val ready = !app.busy && email.isNotBlank() && password.isNotEmpty() &&
        (!registering || username.isNotBlank() && confirm.isNotEmpty())

    fun submit() {
        if (!ready) return
        focus.clearFocus()
        val handle = username.trim().lowercase()
        val address = email.trim()
        if (registering) {
            val error = when {
                !handle.matches(Regex("[a-z0-9_]{3,20}")) -> "Use 3–20 letters, numbers or underscores for your username."
                password.length < 8 -> "Use at least 8 characters for your password."
                password != confirm -> "The passwords don’t match."
                else -> null
            }
            if (error != null) {
                app.notice = error
                return
            }
        }
        app.act {
            val session = if (registering) {
                app.api.auth.signUp(SignUpRequest(handle, address, password, name.trim())).result()
            } else app.api.auth.signIn(SignInRequest(address, password)).result()
            if (session.requiresVerification || session.token == null) {
                verify = address
                password = ""
                confirm = ""
                registering = false
            } else app.signIn(session)
        }
    }

    Column(Modifier.fillMaxSize().background(colors.surfaceVariant).verticalScroll(rememberScrollState())
        .padding(horizontal = 24.dp, vertical = 40.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
        Logo(80.dp)
        Spacer(Modifier.height(16.dp))
        Text("Nagi", fontSize = 38.sp, fontWeight = FontWeight.Bold, letterSpacing = (-1.4).sp)
        Text(if (registering) "Create your account" else "Sign in to your account",
            Modifier.padding(top = 6.dp, bottom = 28.dp), color = colors.onSurfaceVariant)
        Column(Modifier.widthIn(max = 420.dp).fillMaxWidth()) {
            verify?.let {
                Text("Check $it for a verification link, then sign in.", Modifier.padding(bottom = 16.dp),
                    color = colors.primary)
            }
            Surface(shape = RoundedCornerShape(20.dp)) {
                Column {
                    if (registering) {
                        Field("Username", username, { username = it.take(20) })
                        Field("Display name (optional)", name, { name = it.take(50) })
                    }
                    Field("Email", email, { email = it }, KeyboardType.Email)
                    Field("Password", password, { password = it }, KeyboardType.Password,
                        if (registering) null else ::submit)
                    if (registering) Field("Confirm password", confirm, { confirm = it }, KeyboardType.Password, ::submit)
                }
            }
            Spacer(Modifier.height(20.dp))
            Button(onClick = ::submit, enabled = ready, modifier = Modifier.fillMaxWidth().height(54.dp),
                colors = ButtonDefaults.buttonColors(disabledContainerColor = colors.primary.copy(alpha = .18f),
                    disabledContentColor = colors.onSurfaceVariant)) {
                Text(if (registering) "Create account" else "Sign in", fontSize = 16.sp)
            }
        }
        Spacer(Modifier.height(12.dp))
        TextButton(enabled = !app.busy, onClick = {
            registering = !registering
            verify = null
            password = ""
            confirm = ""
        }) { Text(if (registering) "Already have an account? Sign in" else "New to Nagi? Create an account") }
        TextButton(enabled = !app.busy, onClick = { serverDialog = true },
            colors = ButtonDefaults.textButtonColors(contentColor = colors.onSurfaceVariant)) {
            Icon(Icons.Outlined.Dns, null, Modifier.size(16.dp))
            Spacer(Modifier.width(7.dp))
            Text(app.api.server.substringAfter("://"), fontSize = 13.sp)
        }
    }
    if (serverDialog) {
        var address by rememberSaveable { mutableStateOf(app.api.server) }
        val url = serverAddress(address)
        AlertDialog(
            onDismissRequest = { serverDialog = false },
            title = { Text("Nagi server") },
            text = {
                Column {
                    Text("Use nagi.social or a self-hosted Nagi server you trust.")
                    OutlinedTextField(address, { address = it }, Modifier.padding(top = 16.dp),
                        label = { Text("Server address") }, singleLine = true, isError = url == null,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri))
                    TextButton(onClick = { address = ApiClient.BASE_URL }) { Text("Reset to nagi.social") }
                }
            },
            confirmButton = {
                TextButton(enabled = url != null, onClick = {
                    app.changeServer(requireNotNull(url))
                    password = ""
                    confirm = ""
                    verify = null
                    serverDialog = false
                }) { Text("Save") }
            },
            dismissButton = { TextButton(onClick = { serverDialog = false }) { Text("Cancel") } }
        )
    }
}

@Composable
private fun Field(
    label: String, value: String, update: (String) -> Unit,
    type: KeyboardType = KeyboardType.Text, submit: (() -> Unit)? = null
) {
    var visible by remember { mutableStateOf(false) }
    val password = type == KeyboardType.Password
    val colors = MaterialTheme.colorScheme
    TextField(value, update, Modifier.fillMaxWidth(), label = { Text(label) }, singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = type, imeAction = if (submit == null) ImeAction.Next else ImeAction.Go),
        keyboardActions = KeyboardActions(onGo = { submit?.invoke() }),
        visualTransformation = if (password && !visible) PasswordVisualTransformation() else VisualTransformation.None,
        trailingIcon = if (password) {{
            IconButton(onClick = { visible = !visible }) {
                Icon(if (visible) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                    if (visible) "Hide password" else "Show password", Modifier.size(21.dp))
            }
        }} else null,
        colors = TextFieldDefaults.colors(
            focusedContainerColor = Color.Transparent, unfocusedContainerColor = Color.Transparent,
            unfocusedIndicatorColor = if (submit == null) colors.onSurface.copy(alpha = .1f) else Color.Transparent
        ))
}
