2.o@2Os-MacBook-Air-2 ~ % curl -X POST "<https://api.webflow.com/v2/sites/5b9689b27794ec383d778e79/assets>" \
  -H "Authorization: Bearer 1537d6e21cbb2fd3d02e2988dd9df5a5fb51e1201573571f766d7c9f93a30ed1" \
  -H "Content-Type: application/json" \
  -d '{"fileName":"cloudflare.svg","fileHash":"95fa88d0714fc1fc2f376519e7c8bac2"}'
{"uploadDetails":{"acl":"public-read","bucket":"webflow-prod-assets","X-Amz-Algorithm":"AWS4-HMAC-SHA256","X-Amz-Credential":"AKIAQLLHWD6MEJGETLST/20260803/us-east-1/s3/aws4_request","X-Amz-Date":"20260803T201943Z","key":"5b9689b27794ec383d778e79/6a70f7df1aa05aa69c29d9d0_cloudflare.svg","Policy":"eyJleHBpcmF0aW9uIjoiMjAyNi0wOC0wM1QyMToxOTo0M1oiLCJjb25kaXRpb25zIjpbWyJzdGFydHMtd2l0aCIsIiRrZXkiLCI1Yjk2ODliMjc3OTRlYzM4M2Q3NzhlNzkvIl0seyJjYWNoZS1jb250cm9sIjoibWF4LWFnZT0zMTUzNjAwMCJ9LHsiQ29udGVudC1UeXBlIjoiaW1hZ2Uvc3ZnK3htbCJ9LHsic3VjY2Vzc19hY3Rpb25fc3RhdHVzIjoiMjAxIn0sWyJzdGFydHMtd2l0aCIsIiRDb250ZW50LVR5cGUiLCJpbWFnZS9zdmcreG1sIl0sWyJjb250ZW50LWxlbmd0aC1yYW5nZSIsMCwzMTQ1NzI4MF0seyJhY2wiOiJwdWJsaWMtcmVhZCJ9LHsiYnVja2V0Ijoid2ViZmxvdy1wcm9kLWFzc2V0cyJ9LHsiWC1BbXotQWxnb3JpdGhtIjoiQVdTNC1ITUFDLVNIQTI1NiJ9LHsiWC1BbXotQ3JlZGVudGlhbCI6IkFLSUFRTExIV0Q2TUVKR0VUTFNULzIwMjYwODAzL3VzLWVhc3QtMS9zMy9hd3M0X3JlcXVlc3QifSx7IlgtQW16LURhdGUiOiIyMDI2MDgwM1QyMDE5NDNaIn0seyJrZXkiOiI1Yjk2ODliMjc3OTRlYzM4M2Q3NzhlNzkvNmE3MGY3ZGYxYWEwNWFhNjljMjlkOWQwX2Nsb3VkZmxhcmUuc3ZnIn1dfQ==","X-Amz-Signature":"b77f25e6422910f41f9c7cf272949ce4f4e96bd536205458a083cb81ee92d217","success_action_status":"201","content-type":"image/svg+xml","Cache-Control":"max-age=31536000"},"contentType":"image/svg+xml","id":"6a70f7df1aa05aa69c29d9d0","parentFolder":null,"uploadUrl":"<https://webflow-prod-assets.s3.amazonaws.com/","assetUrl":"https://s3.amazonaws.com/webflow-prod-assets/5b9689b27794ec383d778e79/6a70f7df1aa05aa69c29d9d0_cloudflare.svg","hostedUrl":"https://cdn.prod.website-files.com/5b9689b27794ec383d778e79/6a70f7df1aa05aa69c29d9d0_cloudflare.svg","originalFileName":"cloudflare.svg","createdOn":"2026-08-03T20:19:43.687Z","lastUpdated":"2026-08-03T20:19:43.687Z"}%>                                                          2.o@2Os-MacBook-Air-2 ~ %
2.o@2Os-MacBook-Air-2 ~ % FILE="/Users/2.o/businesskit/src/assets/cloudflare.svg"

curl -X POST "<https://webflow-prod-assets.s3.amazonaws.com/>" \
  -F "acl=public-read" \
  -F "bucket=webflow-prod-assets" \
  -F "X-Amz-Algorithm=AWS4-HMAC-SHA256" \
  -F "X-Amz-Credential=AKIAQLLHWD6MEJGETLST/20260803/us-east-1/s3/aws4_request" \
  -F "X-Amz-Date=20260803T201943Z" \
  -F "key=5b9689b27794ec383d778e79/6a70f7df1aa05aa69c29d9d0_cloudflare.svg" \
  -F "Policy=eyJleHBpcmF0aW9uIjoiMjAyNi0wOC0wM1QyMToxOTo0M1oiLCJjb25kaXRpb25zIjpbWyJzdGFydHMtd2l0aCIsIiRrZXkiLCI1Yjk2ODliMjc3OTRlYzM4M2Q3NzhlNzkvIl0seyJjYWNoZS1jb250cm9sIjoibWF4LWFnZT0zMTUzNjAwMCJ9LHsiQ29udGVudC1UeXBlIjoiaW1hZ2Uvc3ZnK3htbCJ9LHsic3VjY2Vzc19hY3Rpb25fc3RhdHVzIjoiMjAxIn0sWyJzdGFydHMtd2l0aCIsIiRDb250ZW50LVR5cGUiLCJpbWFnZS9zdmcreG1sIl0sWyJjb250ZW50LWxlbmd0aC1yYW5nZSIsMCwzMTQ1NzI4MF0seyJhY2wiOiJwdWJsaWMtcmVhZCJ9LHsiYnVja2V0Ijoid2ViZmxvdy1wcm9kLWFzc2V0cyJ9LHsiWC1BbXotQWxnb3JpdGhtIjoiQVdTNC1ITUFDLVNIQTI1NiJ9LHsiWC1BbXotQ3JlZGVudGlhbCI6IkFLSUFRTExIV0Q2TUVKR0VUTFNULzIwMjYwODAzL3VzLWVhc3QtMS9zMy9hd3M0X3JlcXVlc3QifSx7IlgtQW16LURhdGUiOiIyMDI2MDgwM1QyMDE5NDNaIn0seyJrZXkiOiI1Yjk2ODliMjc3OTRlYzM4M2Q3NzhlNzkvNmE3MGY3ZGYxYWEwNWFhNjljMjlkOWQwX2Nsb3VkZmxhcmUuc3ZnIn1dfQ==" \
  -F "X-Amz-Signature=b77f25e6422910f41f9c7cf272949ce4f4e96bd536205458a083cb81ee92d217" \
  -F "success_action_status=201" \
  -F "Content-Type=image/svg+xml" \
  -F "Cache-Control=max-age=31536000" \
  -F "file=@$FILE"
<?xml version="1.0" encoding="UTF-8"?>
<PostResponse><Location>https://webflow-prod-assets.s3.amazonaws.com/5b9689b27794ec383d778e79%2F6a70f7df1aa05aa69c29d9d0_cloudflare.svg</Location><Bucket>webflow-prod-assets</Bucket><Key>5b9689b27794ec383d778e79/6a70f7df1aa05aa69c29d9d0_cloudflare.svg</Key><ETag>"95fa88d0714fc1fc2f376519e7c8bac2"</ETag></PostResponse>%                                        2.o@2Os-MacBook-Air-2 ~ %

Success! ✅
Your image is uploaded. Here’s the public URL:
texthttps://cdn.prod.website-files.com/5b9689b27794ec383d778e79/6a70f7df1aa05aa69c29d9d0_cloudflare.svg
You can open that link in a browser — it should show the Cloudflare SVG.Asset ID (if you want to delete it later):
animate-gaussian6a70f7df1aa05aa69c29d9d0

Perfect — since you can use **local files**, we go the easy **Assets** way (only needs **Site ID**).

### Upload local image → get public URL

**Step 1: Get the upload details**

```bash
# On Mac
FILE_HASH=$(md5 -q photo.jpg)

# On Windows (PowerShell) or Linux
# FILE_HASH=$(certutil -hashfile photo.jpg MD5 | findstr /v "hash" | findstr /v "CertUtil")
# or
# FILE_HASH=$(md5sum photo.jpg | awk '{print $1}')

curl -X POST "https://api.webflow.com/v2/sites/YOUR_SITE_ID/assets" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"fileName\": \"photo.jpg\",
    \"fileHash\": \"$FILE_HASH\"
  }"
```

You’ll get a response with:

- `hostedUrl` ← this is the final image URL
- `uploadUrl`
- `uploadDetails`

**Step 2: Upload the actual file**

```bash
curl -X POST "PASTE_uploadUrl_HERE" \
  -F "acl=public-read" \
  -F "bucket=PASTE_bucket" \
  -F "X-Amz-Algorithm=PASTE" \
  -F "X-Amz-Credential=PASTE" \
  -F "X-Amz-Date=PASTE" \
  -F "key=PASTE_key" \
  -F "Policy=PASTE" \
  -F "X-Amz-Signature=PASTE" \
  -F "success_action_status=201" \
  -F "Content-Type=image/jpeg" \
  -F "file=@photo.jpg"
```

(Just copy every field from the `uploadDetails` object you got in Step 1.)

---

### Even simpler one-command version (if you have `jq`)

```bash
FILE="photo.jpg"
SITE_ID="your_site_id"
TOKEN="your_token"

FILE_HASH=$(md5 -q "$FILE" 2>/dev/null || md5sum "$FILE" | awk '{print $1}')

META=$(curl -s -X POST "https://api.webflow.com/v2/sites/$SITE_ID/assets" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"fileName\":\"$FILE\",\"fileHash\":\"$FILE_HASH\"}")

echo "Your image URL:"
echo "$META" | jq -r '.hostedUrl'

# Upload the file
UPLOAD_URL=$(echo "$META" | jq -r '.uploadUrl')
curl -s -X POST "$UPLOAD_URL" \
  $(echo "$META" | jq -r '.uploadDetails | to_entries[] | "-F \(.key)=\(.value)"') \
  -F "file=@$FILE"
```

After this finishes, the `hostedUrl` is your single public image URL.

Want me to make a version for Windows or for phone (Termux)?

**Yes**, you can delete assets via the API.

### Delete an asset

```bash
curl -X DELETE "https://api.webflow.com/v2/assets/ASSET_ID" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

- Needs `assets:write` scope
- Returns empty success (204 No Content)
- Soft delete (not permanently recoverable via API)

---

### How to get the Asset ID

```bash
curl "https://api.webflow.com/v2/sites/YOUR_SITE_ID/assets" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

In the response you’ll see:

```json
{
  "id": "67f3a8c1b2e94d001a3f5e9c",   ← this is the ASSET_ID
  "hostedUrl": "https://cdn.prod.website-files.com/...",
  "originalFileName": "photo.jpg"
}
```

---

### Full example

```bash
# List assets to find the ID
curl "https://api.webflow.com/v2/sites/YOUR_SITE_ID/assets" \
  -H "Authorization: Bearer YOUR_TOKEN"

# Delete it
curl -X DELETE "https://api.webflow.com/v2/assets/PASTE_ASSET_ID_HERE" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

That’s it.
