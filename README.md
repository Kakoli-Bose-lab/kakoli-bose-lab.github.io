# Bose Lab website

A plain website with nothing to install. Double-click `index.html` to see it.

## Making changes

| To change | Do this |
|---|---|
| Logo | Save it as `images/logo.png` |
| Dr. Bose's photo | Replace `images/Kakoli.jpg` (upright photos work best) |
| Lab members and alumni | Edit `data/team.js` |
| Publications | New PubMed papers are added every Monday. To add one by hand, edit `data/publications.js`, newest first. To hide one, put `//` at the start of its line |
| Other text | Edit `index.html` |
| Colours | Edit the top of `style.css` |

File names must match exactly, including lowercase letters.

## Putting it online with GitHub Pages

1. Create a GitHub account for the lab. The username becomes the web address.
2. Create a **public** repository named `USERNAME.github.io`, using that username.
3. Choose **Add file > Upload files**, drag in everything inside this folder, and commit.
4. Open **Settings > Pages**. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`.
5. After a few minutes the site is live at `https://USERNAME.github.io`.

Everything in the repository is public, so never upload unpublished data or private documents.
