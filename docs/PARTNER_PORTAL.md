# Partner portal setup

Partners log in at `/partners`. They approve drafts before anything goes up, see how posts did, see taps on their link, and find their deal and payment link. You log in at the same place with your own password and get the controls.

Nothing about partners is stored in this code, because the repo is public. It all lives in a private database you own.

## Set it up (about 10 minutes, on a computer)

1. Go to **vercel.com** and open the **tipoff-talk** project.
2. Open **Storage**, choose **Create Database**, then **Upstash** (Redis). Pick the free plan and connect it to **tipoff-talk**. Tick both **Production** and **Preview**. Vercel fills in the two database settings (`KV_REST_API_URL` and `KV_REST_API_TOKEN`) by itself.
3. Open **Settings > Environment Variables** and add `PORTAL_ADMIN_PASSWORD`. Make up a long password, at least 12 characters, that you don't use anywhere else. Turn on **Sensitive**, and tick **Production** and **Preview**.
4. Open **Deployments** and redeploy the newest one.
5. Go to `/partners` on the site and log in with that password.

Never paste the password or the database settings into a chat, an email or this repo.

## Using it

- **Add a partner:** name, team, deal, dates, payment link, and the line and link for their team page.
- **Their login:** tap **Make their login** and send them the link. It works like a key, so send it only to them. If it gets out, make a new one and the old one stops working.
- **New draft:** add the picture, caption and date. For a reel, add a cover picture and a link to the video.
- **They answer:** "Looks good" or "Ask for a change", with a note. If you edit a draft after they approve it, they have to approve it again.
- **After it's up:** open the post, tap **It's up on Instagram**, paste the link and copy the numbers from Instagram's insights.

## Good to know

- Vercel's login wall (**Deployment Protection**) blocks partners too. They can get in once the real domain is connected, or once that wall is off.
- It doesn't take payments. The button opens whatever Stripe, PayPal or Square link you add.
- It doesn't send emails or texts. Message a partner when a draft is ready.
- The free database plan holds 250 MB and 500,000 actions a month. Delete old drafts if it ever fills up.
- Team page spots always say "Paid partnership" and only show between the deal's start and end dates.
- "Seen" and "taps" are counted on the site only, once a day per phone. Your own phone never counts once you've logged in on it. Someone determined could still inflate them.
- **Once a post is up, it's locked.** You can still change the link, the date and the numbers.
- **The deal so far:** you and your partner can both save the results as a PDF or a spreadsheet.
- **End this deal** takes them off the team page and keeps every post and number. Deleting a partner wipes everything.

## Trying it on your own computer

`PORTAL_ADMIN_PASSWORD=pick-a-long-one npm run dev`, then open `http://localhost:8080/partners/`. Without a database, everything disappears when you stop it.

**How views and taps are protected:** each phone counts once a day. On top of that, one internet connection can add at most 20 views and 20 taps a day for each partner, so nobody can pump the numbers up. Login guesses are limited to 10 every 15 minutes, and that limit can't be reset.
