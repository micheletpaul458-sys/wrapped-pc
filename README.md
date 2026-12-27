# Wrapped PC 2026

**English** · [Français](README.fr.md)

Your 2026 on your computer, told in about thirty animated cards. Everything is read and worked out on the spot. Nothing is sent anywhere.

**[Download for Windows or Mac](https://github.com/micheletpaul458-sys/wrapped-pc/releases/latest)** · free, no account, nothing to install first

![Number of files](assets/screenshots/files-en.jpg)

## What you will see

About four minutes, in four chapters you can skip:

- **Your rhythm**: favorite month, day and hour, record day, longest streak, longest break, the year in 365 squares, your latest night.
- **Your files**: types, total weight, biggest file, screenshots, names like "final v2 (3)", oldest file still in use, star folder.
- **Your web**: most visited sites, number of sites, morning and night sites, short-lived crush.
- **The finale**: battle of the halves, trophies, and your profile among seven animals.

Three guesses are slipped in along the way. At the end, a summary can be saved as a 1080 × 1920 picture.

| | |
|---|---|
| ![Record day](assets/screenshots/record-en.jpg) | ![The year day by day](assets/screenshots/year-en.jpg) |
| ![Favorite hour](assets/screenshots/hour-en.jpg) | ![File names](assets/screenshots/names-en.jpg) |
| ![Trophies](assets/screenshots/trophies-en.jpg) | ![Night Owl profile](assets/screenshots/profile-en.jpg) |

<img src="assets/screenshots/export-en.png" alt="Exported summary picture" width="270">
<img src="assets/screenshots/card-en.png" alt="Picture of a single card" width="270">

*These screenshots show the built-in demo: the data is made up.*

## Privacy

- **Everything stays on your computer.** Your data is processed locally.
- **Nothing is sent anywhere.** No account, no upload, no usage tracking.
- **The code is the proof.** Any change that breaks these rules is to be refused.

## Install

Take the file for your computer from the [latest release](https://github.com/micheletpaul458-sys/wrapped-pc/releases/latest). You do not need to install Python or anything else.

**Windows 10 or 11**: download `Wrapped-PC-2026-windows.exe` and double-click it. Windows may show a blue "Windows protected your PC" screen, because the program is not signed with a paid certificate. Choose **More info**, then **Run anyway**.

**Mac**: download the *apple-silicon* version (M1 and later) or the *intel* version, unzip it and double-click it. On first launch macOS blocks it, for the same reason. Open **System Settings → Privacy & Security** and choose **Open Anyway**. macOS then asks for access to each folder; if you refuse one, it is simply left out.

## Use

1. Choose the folders and browsers to read, or press **Try the demo**.
2. Watch the cards. They move on by themselves; use the arrows, the arrow keys or a click, and the space bar to pause.
3. Save the summary at the end, or any card with **Share**, as a picture if you like.

Seven languages: English, French, Spanish, Brazilian Portuguese, German, Italian and Dutch. The program follows your system's language, or uses English if it is not in the list. The menu at the top right changes it at any time.

Music and sounds follow the animations, and the button next to the menu turns them off. The **Share** button turns the card on screen into a vertical picture (1080 × 1920) to save or copy. File, folder and site names stay hidden unless you tick the box.

## What is read, and what is not

| | |
|---|---|
| **Files** | Names, types, sizes and dates. Never the contents. Hidden files, links and app folders are skipped. |
| **History** | Visited sites and dates from Chrome, Edge and Firefox, read from a temporary copy that is deleted right after. |
| **Never** | Passwords, cookies, file contents. The program refuses to open the files that hold them. |
| **Internet** | The program makes no connection. Its window can only talk to the program itself, on your computer. Fonts are included. |
| **Changes** | None. The only file created is the picture you choose to save. |
| **The picture** | No file, folder or site names, unless you tick the box shown next to the picture. |

## Good to know

- **Browser history does not cover the whole year.** Chrome and Edge usually keep about 90 days. The web chapter shows the period actually available for each browser.
- **A file counts once, on the day it was last modified** (or created, if it was not modified in 2026). Copying, unzipping or syncing many files at once can therefore inflate a month or an hour.
- **Missing data is not made up.** With too little data, or a tie, the card does not appear.
- If a browser's history cannot be read, close the browser and try again.

### Profiles

The first rule that matches wins, with at least 30 files (or 30 page views if no folder was read).

| Profile | Rule |
|---|---|
| Night Owl | 35% or more of activity between 9 PM and 5 AM |
| Early Bird | 30% or more between 5 AM and 9 AM |
| Cheetah | 35% or more in a single month (files only) |
| Weekend Cat | 40% or more on Saturday and Sunday |
| Peacock | 50% or more images (files only) |
| Ant | 50% or more documents (files only) |
| Chameleon | none of the above |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). To report a security or privacy problem,
read [SECURITY.md](SECURITY.md) first. Developers can start with
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## License

[MIT](LICENSE). The Anybody font is under the [SIL Open Font License](src/wrappedpc/web/fonts/OFL-Anybody.txt).
