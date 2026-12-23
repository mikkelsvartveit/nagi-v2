# Nagi external beta

## App Store Connect → TestFlight → Test Information

**Beta app description**

Share a photo or a set of up to ten with friends. Follow people you know, see their latest posts in order, and like your favorites. Your account starts private, so you decide who follows you.

**Feedback email:** nagi@mikkelsvartveit.com

**Privacy policy and support:** https://nagi.social/privacy.html

**What to test**

Try uploading multiple photos, swiping and zooming, searching for a friend, requesting to follow them and accepting a request. Check that private posts stay out of other people’s feeds. Send feedback through TestFlight with your device, iOS version and steps to reproduce any problems.

**Beta App Review notes**

Leave the server set to nagi.social and use the supplied email and password. The review account is verified and has a private sample post. No verification code is required. The feed shows your own posts and accounts you follow. Use Create to select photos and publish a post. Use the three dots on your own post to enable or disable a public link, or delete the post.

Use Search to find other profiles. On another member’s profile or post, tap the three dots to report or block. Reports go to the server’s moderation queue and trigger an email alert. Blocking removes follows, requests and likes between the accounts and hides each member from the other. The server screens text and images before publication.

The gear opens Settings. Safety & Support includes Blocked Accounts, community rules, privacy information and contact details. Account → Delete Account requires your password and a final confirmation. Deletion is permanent.

## Before each submission

- Confirm the reviewer can sign in, has sample content and can reach the live API. Put credentials only in the private review fields. Supply the responsible person’s name, phone and email. Replace the reviewer account if deleted.
- Monitor the support inbox and server report queue during testing. See the repository README for moderation commands.
- Verify the privacy policy, data declarations and export classification against the build and current service. The app uses Apple networking and Keychain. Declare user-generated content in the age rating questions.
- Regenerate the project with `xcodegen generate`, select the paid development team for `social.nagi.ios`, and test on a physical device. Check the build number against prior uploads and follow `AGENTS.md` if incrementing.
- Archive for a generic iOS device. Validate and upload using App Store Connect distribution with external testing enabled. After processing, create an internal group if needed, then add the build to an external group, fill in What to Test and submit for review. Invite friends by email after approval.
