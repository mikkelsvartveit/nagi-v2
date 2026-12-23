package social.nagi.android

import kotlinx.serialization.json.Json
import org.junit.Assert.*
import org.junit.Test
import social.nagi.api.models.UserProfileResponse

class ApiTest {
    @Test fun serverAddressAcceptsOnlyTrustedOrigins() {
        assertEquals("https://nagi.social", serverAddress(" nagi.social/ "))
        assertEquals("https://photos.example:8443", serverAddress("https://photos.example:8443"))
        assertNull(serverAddress("http://photos.example"))
        assertNull(serverAddress("https://name@photos.example"))
        assertNull(serverAddress("https://photos.example/api"))
        assertNull(serverAddress("https://photos.example?redirect=here"))
    }

    @Test fun distinguishesPrivateProfilesWithNoRequestFromPendingRequests() {
        fun profile(follow: String) = Json.decodeFromString<UserProfileResponse>("""
            {"profileUser":{"id":"1","username":"astrid","name":"","image":null,"bio":"","isPublic":false},
             "isOwnProfile":false,"canViewPosts":false,"follow":$follow,"postCount":0,"posts":[]}
        """)
        assertNull(profile("null").follow)
        assertEquals(false, profile("""{"accepted":false}""").follow?.accepted)
    }
}
