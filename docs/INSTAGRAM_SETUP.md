# Connect Instagram

About 20 minutes, once. The site shows your latest posts by itself after this.

**Never paste your access token into a chat, an email or a file in this project.** It only goes in Vercel.

## 1. Check your Instagram account
In the Instagram app: Settings > Account type and tools. It needs to be a **professional** account (creator or business), and public.

## 2. Make a Meta app
1. Go to [developers.facebook.com](https://developers.facebook.com) and log in. Accept the developer sign-up if it asks.
2. Tap **My Apps**, then **Create App**.
3. If it asks what the app is for, pick **Other**, then the type **Business**.
4. Name it `TipoffTalk Site`, add your email and create it.

You don't need App Review, because the app only reads your own account.

## 3. Get your access token
1. In the app dashboard, find **Instagram** and tap **Set up**.
2. Open **Instagram > API setup with Instagram login**.
3. Under **Generate access tokens**, tap **Add account** and log in as @tipofftalk.
4. Tap **Generate token** and copy it. Meta shows it once.

## 4. Put it in Vercel
1. Open your project on [vercel.com](https://vercel.com), then **Settings > Environment Variables**.
2. Name: `INSTAGRAM_ACCESS_TOKEN`. Value: paste the token. Turn on **Sensitive**. Save.
3. Go to **Deployments**, open the menu on the newest one and tap **Redeploy**.

Your posts now show on the home page, on matching team pages and on matching player pages.

## 5. Stop it from expiring
The token lasts 60 days. To renew it by itself, open **Storage** in Vercel, add **Upstash for Redis** (free plan) to the project and redeploy. Without this, repeat step 3 and 4 every 60 days.

## Quicker option: Behold
1. Make a free account at [behold.so](https://behold.so) and connect @tipofftalk.
2. Create a **JSON** feed and copy its address. It starts with `https://feeds.behold.so/`.
3. In Vercel add it as `BEHOLD_FEED_URL` and redeploy.

The free plan shows 6 posts and updates daily. When you add `INSTAGRAM_ACCESS_TOKEN` later, the site switches to it by itself.

## Fix a wrong tag
Posts are tagged from the caption: team names, player names, nicknames and hashtags. To change one, edit `site/dist/instagram-tags.js`. The instructions are at the top of that file.
