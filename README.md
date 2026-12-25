# CodeAlpha_SocialMediaApp

**SocialHub** is a mini social media platform built for **Task 2** of the CodeAlpha Full Stack Development internship. Users can create profiles, post text and photos, like and comment on posts, and follow each other to build a personal feed.


## Features

- **Accounts:** register and log in with email and password (passwords hashed with bcrypt, sessions with JWT)
- **Profiles:** name, username, bio, avatar, post / follower / following counts, "Joined" date
- **Edit profile:** change name and bio, upload or remove a profile photo
- **Posts:** text up to 500 characters, optional image (JPEG, PNG, GIF, WebP up to 2 MB), delete your own posts
- **Feed:** your posts plus posts from people you follow, newest first, with "Load more" pagination
- **Likes:** toggle like / unlike with instant feedback
- **Comments:** add comments on any post; delete your own, or any comment on your own post
- **Change password:** from Edit profile, enter your current password and a new one
- **Delete account:** from Edit profile, confirm with your password; removes your posts, comments, likes, follows and photos
- **Follow system:** follow and unfollow from profiles and suggestions; followers and following lists
- **Discover people:** "Who to follow" suggestions and a people search in the navbar
- **Responsive:** works on phones, tablets and desktops; follows the system dark mode

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript (no framework) |
| Backend | Node.js, Express |
| Database | MongoDB Atlas with Mongoose |
| Auth | JWT, bcryptjs |
| Uploads | Multer (images are stored in MongoDB, so they survive redeploys on free hosts) |

## Project structure

```
CodeAlpha_SocialMediaApp/
  server/
    models/        User, Post, Comment, Image
    routes/        auth, users, posts, comments, images
    middleware/    auth.js (JWT check)
    utils/         helpers.js
    seed.js        demo data (uses seed-images/, made by generate_images.py)
    server.js
  client/
    index.html     feed + who to follow
    profile.html   profile page
    login.html     login and register
    css/style.css
    js/            api, ui, components, feed, profile, login, config
```

## Run it locally

1. Install Node.js 18 or newer and create a free MongoDB Atlas cluster.
2. Create `server/.env`:
   ```
   MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/socialhub
   JWT_SECRET=any-long-random-string
   PORT=5000
   ```
3. Install and start:
   ```
   cd server
   npm install
   npm run seed     # optional: 30 demo users with photos, ~85 posts, likes, comments (password: password123)
   npm run dev
   ```
4. Open http://localhost:5000. The Express server also serves the frontend.

Demo logins after seeding: `ali@demo.test`, `sara@demo.test`, `hamza@demo.test`, `zainab@demo.test`, `bilal@demo.test`, or `<first name>@demo.test` for the other 25 users, e.g. `ayesha@demo.test` (all with `password123`).

## API overview

All routes except register, login and image viewing need `Authorization: Bearer <token>`.

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Create account, log in |
| GET | `/api/auth/me` | Current user |
| GET | `/api/users/search?q=` | Search people |
| GET | `/api/users/suggestions` | People you don't follow yet |
| GET | `/api/users/:username` | Profile with counts |
| PUT | `/api/users/me` | Edit name, bio, avatar |
| POST | `/api/users/:id/follow` | Follow / unfollow (toggle) |
| GET | `/api/users/:username/followers`, `/following` | Lists |
| POST | `/api/posts` | Create a post |
| GET | `/api/posts/feed` | Feed (cursor pagination: `?limit=&before=`) |
| GET | `/api/posts/user/:username` | A user's posts |
| DELETE | `/api/posts/:id` | Delete your own post |
| POST | `/api/posts/:id/like` | Like / unlike (toggle) |
| POST, GET | `/api/posts/:id/comments` | Add / list comments |
| DELETE | `/api/comments/:id` | Delete a comment |
| POST, GET | `/api/images`, `/api/images/:id` | Upload / view an image |

## Security notes

- Passwords are hashed; the password field is never returned by the API
- Uploads are checked by their real file signature, not the filename, and SVG is rejected
- Query values are type-checked and user input is escaped before use in searches
- The frontend inserts user text as plain text only, so posts and comments cannot inject HTML


## Deploy (Render)

1. Push this repo to GitHub.
2. In MongoDB Atlas → Network Access, allow `0.0.0.0/0` so Render can connect.
3. On Render: **New → Web Service**, pick this repo, then set:
   - Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Environment variables: `MONGO_URI`, `JWT_SECRET` (a long random string), `NODE_ENV=production`
4. After the deploy finishes, open the `.onrender.com` link. The same service serves the API and the frontend.

## Author

Built by **ABDUR REHMAN** as part of the CodeAlpha Full Stack Development Internship.
