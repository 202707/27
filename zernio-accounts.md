you

delte support from the platform

zernio ai

If you mean “remove/disable a supported platform” in Zernio, there isn’t an API to globally delete platform support (e.g., “remove TikTok from Zernio”). Platforms are fixed capabilities of the product.

What you can do via the API is one of these:

Disconnect / remove a specific social account on that platform
This removes that connected account from your workspace so it can’t be posted to.
Stop posting to that platform by deleting/canceling scheduled posts (or removing that account from a queue/profile workflow).
If you tell me which platform (e.g., TikTok) and whether you want to remove one connected account or all accounts on that platform, I can show the exact request pattern.

Typical API shape (example)
Disconnect a social account

curl -X DELETE "<https://zernio.com/api/v1/social-accounts/{social_account_id}>" \
  -H "Authorization: Bearer sk_your_token"
Delete a scheduled post

curl -X DELETE "<https://zernio.com/api/v1/posts/{post_id}>" \
  -H "Authorization: Bearer sk_your_token"
Reply with:

the platform name,
what you’re trying to achieve (“disconnect account” vs “delete scheduled posts”), and
(if you have it) the social_account_id or how you’re listing accounts now, and I’ll tailor the exact steps.
you

dlete post from platfomr

zernio ai

To delete a post (so it won’t publish to the platform), delete the Post in Zernio. That removes/cancels it across the platforms/accounts it was scheduled to.

Delete a post by ID

curl -X DELETE "<https://zernio.com/api/v1/posts/{post_id}>" \
  -H "Authorization: Bearer sk_your_token"
If you only want to remove it from one platform/account
Zernio posts are typically scheduled to one or more social_accounts. To remove it from just one destination, you usually either:

update the post to remove that destination (if supported by the update endpoint), or
delete the post and recreate it for the remaining accounts.
Tell me:

Do you want to delete the entire post, or remove it from one platform only?
What’s the post_id (or share the JSON you got when creating/listing it)?
you

i want to delte from all platfrom or 1 just tell how to dlete?

zernio ai

Delete from all platforms (cancel the post entirely)
Delete the post resource:

curl -X DELETE "<https://zernio.com/api/v1/posts/{post_id}>" \
  -H "Authorization: Bearer sk_your_token"
That cancels/removes the scheduled post everywhere it was going to publish.

Delete from only 1 platform/account (remove one destination)
There isn’t a universal “delete only one destination” endpoint I can confirm without the specific Zernio posts schema you’re using. In most cases you do one of these:

Option A (preferred if supported): update the post’s destinations
PATCH/PUT the post and remove the target social_account_id from its destination list.

Example pattern:

curl -X PATCH "<https://zernio.com/api/v1/posts/{post_id}>" \
  -H "Authorization: Bearer sk_your_token" \
  -H "Content-Type: application/json" \
  -d '{
    "social_account_ids": ["acct_1","acct_3"]
  }'
(You’d omit the one you want to remove.)

Option B: delete + recreate

DELETE the post (as above)
Create a new post scheduled to the remaining account(s)
If you paste a sample response from GET /posts/{post_id} (or tell me what field lists the destinations—social_account_ids, destinations, etc.), I’ll give you the exact PATCH body to remove just one platform.

you

when i choose multiple plaform its post_id is smae or different per platfomr?

zernio ai

In Zernio, a Post is the core resource, so when you schedule one post to multiple platforms/accounts, it’s typically one post_id representing that scheduled item, with multiple destinations under it.

Deleting that post_id cancels it for all selected platforms/accounts.
If you need to affect only one platform/account, you generally edit the post’s destinations (remove one social_account_id) if the API supports updating destinations, otherwise delete + recreate.
If you want, tell me how you’re creating the post (the request JSON) or paste the response you get back—then I can point to the exact fields that indicate whether it’s one post with multiple destinations or separate posts per destination in your case.

you

which platform support delted after published and how to do?

zernio ai

Whether you can delete a post after it’s already published depends on the platform and on whether Zernio exposes a “delete published post” operation for that platform. I can’t confirm a definitive per-platform list for Zernio without the specific docs page/endpoint list you’re using, but here’s what’s generally true across platforms:

Platform reality (what’s usually possible)
X (Twitter): deletion is supported (tweets can be deleted).
Facebook Pages: deletion is supported (page posts can be deleted).
LinkedIn: deletion is supported (UGC posts can be deleted).
Reddit: deletion is supported (posts can be deleted by the author/app).
Pinterest: deletion is supported (pins can be deleted).
YouTube: deletion is supported (videos can be deleted, but not always via every API integration).
Instagram: deletion is possible for feed posts/reels, but API permissions/limitations may apply; some schedulers can’t delete via API in all cases.
TikTok: deletion is possible, but API support is more limited and varies by app approval/scopes.
Google Business Profile: deletion/editing exists for some content types, but can be restricted.
Threads / Bluesky: capabilities vary; deletion may or may not be exposed via the integration.
So: “supported by the platform” ≠ “supported by Zernio API endpoint you have access to”.

How to do it in Zernio (typical pattern)
To delete after publishing, Zernio usually needs the platform’s native ID (often stored on the post as something like external_id, platform_post_id, etc.). Then you call a delete endpoint against the published item.

Common patterns you might see:

Delete the Zernio post record (only affects scheduled items; may not delete already-published content)

curl -X DELETE "<https://zernio.com/api/v1/posts/{post_id}>" \
  -H "Authorization: Bearer sk_your_token"
Delete the published item (platform deletion) — endpoint name varies, e.g.
DELETE /posts/{post_id}/published
or DELETE /publications/{publication_id}
or DELETE /social-accounts/{id}/posts/{external_post_id}
I don’t want to invent the exact endpoint path if your Zernio workspace uses a different one.

Tell me 2 things and I’ll give the exact request
Which platform (X, Instagram, LinkedIn, etc.)?
Paste the JSON from GET <https://zernio.com/api/v1/posts/{post_id}> (or the part showing the published result), especially fields like:
status (published?)
platform_post_id / external_id / publication_id
social_account_id
With that, I can point you to the correct delete call (and whether Zernio can delete it post-publish for that platform).
