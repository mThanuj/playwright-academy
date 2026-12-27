# Learner guide: install and start Playwright Academy

This guide takes you from "I have nothing installed" to "the academy is open in my browser". You do
not need to know anything about programming. Every new word is explained the first time it appears.

The guide has these parts:

1. [What you need](#1-what-you-need)
2. [Install Node.js](#2-install-nodejs)
3. [Get the academy](#3-get-the-academy)
4. [Open a terminal in the academy folder](#4-open-a-terminal-in-the-academy-folder)
5. [Install and start the academy](#5-install-and-start-the-academy)
6. [Stop and start again](#6-stop-and-start-again)
7. [Your progress and backups](#7-your-progress-and-backups)
8. [Troubleshooting](#8-troubleshooting)

Go slowly. Each step shows what you should see. If what you see is different, jump to
[Troubleshooting](#8-troubleshooting).

## 1. What you need

- A computer running Windows, macOS, or Linux.
- An internet connection for the one-time installation. After that, the academy works without the
  internet.
- About 1 GB of free disk space.
- A current web browser. Chrome and Edge are the best tested.
- About 30 minutes for the first installation.

You do not need an account, a credit card, or any programming tools. You will install one free
program, Node.js, which the academy needs in order to run.

**New words used in this guide**

- A **terminal** is a window where you type instructions to your computer instead of clicking.
  Each instruction is called a **command**. You type a command and press Enter.
- **Node.js** is a free program that runs JavaScript (a programming language) on your computer. The
  academy is built with it.
- **npm** is a tool that comes with Node.js. It downloads the extra pieces ("packages") that the
  academy needs.
- A **folder** is a place on your computer that holds files, like a drawer holds papers.

## 2. Install Node.js

The academy needs Node.js version 26 or newer. Choose the version marked **LTS** (long-term
support). LTS means "stable, and kept up to date for a long time".

Download Node.js only from its official website: <https://nodejs.org>.

### Windows

1. Open <https://nodejs.org> in your browser and go to the download page.
2. Choose the **LTS** version and download the Windows installer. Its name ends in `.msi`.
3. Open the downloaded file. Click **Next** on each screen and keep the choices that are already
   selected.
4. If Windows asks whether this app may make changes to your device, click **Yes**.
5. Click **Finish** when the installer is done.

### macOS

1. Open <https://nodejs.org> in your browser and go to the download page.
2. Choose the **LTS** version and download the macOS installer. Its name ends in `.pkg`.
3. Open the downloaded file and follow the steps. Keep the choices that are already selected.
4. When it asks for a password, type the one you use to log in to your Mac.
5. Close the installer when it says the installation was successful.

### Linux

The Node.js version in your distribution's software store is often too old for the academy.
Instead, open <https://nodejs.org>, go to the download page, choose the **LTS** version and
**Linux**. The page shows commands to copy into your terminal, one at a time. Follow them.

### Check that it worked

Close every terminal window that was already open (they do not know about the new installation
yet). Open a new terminal (see [part 4](#4-open-a-terminal-in-the-academy-folder) for how) and type
this, then press Enter:

```
node -v
```

You should see a version number, like this (your numbers may be different):

```
v26.1.0
```

The number after the `v` must be **26 or higher**. Then check npm:

```
npm -v
```

You should see a number such as `11.4.2`. If either command shows an error instead, see
[Troubleshooting](#8-troubleshooting).

## 3. Get the academy

The academy lives in a public repository (an online home for a project's files) at
<https://github.com/mThanuj/playwright-academy>. You do not need an account to download it.

### Option A: download a ZIP file (easiest)

1. Open <https://github.com/mThanuj/playwright-academy> in your browser.
2. Click the green **Code** button.
3. Click **Download ZIP**. A file named `playwright-academy-main.zip` is saved, usually in your
   Downloads folder.
4. Unpack it:
   - **Windows:** right-click the file and choose **Extract All...**, then **Extract**.
   - **macOS:** double-click the file.
   - **Linux:** right-click the file and choose **Extract Here** (or use your file manager's
     equivalent).
5. You now have a folder named `playwright-academy-main`. **On Windows there are often two of them,
   one inside the other**: `playwright-academy-main\playwright-academy-main`. The academy folder is
   the one that contains the file `package.json` and folders such as `apps` and `packages`. Open the
   folder, and if all you see inside is one more folder with the same name, open that one too. The
   folder that shows `package.json` is the one to use.
6. You can move that folder anywhere you like, for example into your Documents folder. Choose a
   place you will remember.

### Option B: git clone (if you already use git)

**git** is a tool that copies and tracks project files. If you know it, run:

```
git clone https://github.com/mThanuj/playwright-academy.git
```

This creates a folder named `playwright-academy`. If you have never used git, use Option A.

## 4. Open a terminal in the academy folder

Commands run in a "current folder". You need a terminal whose current folder is the academy folder
(the one that contains a file named `package.json`).

### Windows

- **Easiest:** open the academy folder in File Explorer. Click the address bar at the top (where the
  folder path is shown), type `cmd`, and press Enter. A black window opens, already in that folder.
- **Windows 11 alternative:** right-click an empty space inside the folder and choose **Open in
  Terminal**.

### macOS

1. Press Command and Space, type `Terminal`, and press Enter.
2. Type `cd` followed by one space. Do not press Enter yet.
3. Drag the academy folder from Finder into the Terminal window. Its path appears after `cd `.
4. Press Enter.

### Linux

- In many file managers you can right-click an empty space in the folder and choose **Open in
  Terminal**.
- Otherwise open your Terminal program and type `cd` followed by the folder's path, for example:

```
cd ~/Downloads/playwright-academy-main
```

### Check that you are in the right folder

List the files in the current folder. On macOS and Linux type `ls`. On Windows Command Prompt type
`dir`. Press Enter. You should see `package.json` in the list, together with folders such as `apps`
and `packages`:

```
apps   docs   package.json   packages   README.md   ...
```

If you do not see `package.json`, you are in the wrong folder. The most common reason is the
double folder from part 3: you opened the outer `playwright-academy-main`, and the academy is the
`playwright-academy-main` folder inside it. Fix it like this:

- **Any system, in the terminal:** type `cd playwright-academy-main` and press Enter. (`cd` means
  "change directory": it moves the terminal into a folder, here the one inside the folder you were
  in.) Then list the files again and look for `package.json`.
- **Windows, with File Explorer:** close the terminal, open the folder inside, check that you can see
  `package.json` in it, click the address bar, type `cmd`, and press Enter.
- **macOS:** close the terminal window, open a new one, type `cd ` with a space, and drag the inner
  folder (the one that shows `package.json` in Finder) into the window. Press Enter.
- **Linux:** in your file manager, open the inner folder and choose **Open in Terminal**, or type
  `cd` followed by its path.

If you ran `npm install` in the wrong folder, it stops with an error that mentions `package.json`
or `ENOENT` ("no such file or directory"). Nothing is damaged: move into the right folder as above
and run `npm install` again.

## 5. Install and start the academy

You do these two commands in the terminal you just opened.

### Install the academy's pieces (once)

```
npm install
```

This downloads everything the academy needs and prepares its database tools. It can take a few
minutes and prints a lot of text. That is normal. When it finishes you should see lines like these
near the end (the numbers will differ):

```
Generated Prisma Client (7.10.1) to ./src/generated/prisma in 22ms

added 539 packages, and audited 552 packages in 47s
```

The install worked if it ends with a line that starts with `added`. Notes from npm about "funding",
"deprecated" packages, or "vulnerabilities" are only notices, not failures. Do not run
`npm audit fix --force`: it can change the project's pinned versions and break it.

You only need to do `npm install` once (or again after you download a newer copy of the academy).

### Start the academy

```
npm start
```

Every time you run `npm start`, the academy first builds its web pages. This takes a few seconds
and prints many lines of text, so a short wait before the academy is ready is normal. When it is
ready, the terminal shows this (the folder path will be yours):

```
Playwright Academy is running.

  Open: http://127.0.0.1:4400
  Progress is saved in: C:\Users\you\Documents\playwright-academy-main\data

Press Ctrl+C to stop.
```

### Open it in your browser

Open your web browser and go to this address:

```
http://127.0.0.1:4400
```

You should see the academy's Dashboard. `127.0.0.1` means "this computer", so only you can reach the
academy. Start with the lesson called **Welcome**.

Leave the terminal window open while you study. The academy runs inside it.

## 6. Stop and start again

**To stop the academy:** click on the terminal window and hold the Control key while pressing `C`
(written Ctrl+C). The "Press Ctrl+C to stop" line is a reminder. You can then close the window.

**To start it again later:**

1. Open a terminal in the academy folder (part 4).
2. Run `npm start`.
3. Open `http://127.0.0.1:4400` in your browser.

You do not need to run `npm install` again. Your progress is still there (see below).

## 7. Your progress and backups

The academy saves everything automatically, in a folder named `data` inside the academy folder. The
main file is `academy.db`. Nothing is sent over the internet.

Your choice of light or dark theme is saved by your browser, not in `data`.

**Back up your progress.** Stop the academy first (Ctrl+C), then copy the whole `data` folder to a
safe place, such as a USB drive or a cloud folder.

**Restore a backup.** Stop the academy, put the backed-up `data` folder back inside the academy
folder (replace the current one), and start the academy again.

**Start from the beginning.** There are two ways:

- In the academy, open **Settings**, find **Reset progress**, type `RESET`, and click **Reset
  progress**. This keeps your name and clears your lessons, attempts, and assessment results.
- Or stop the academy and delete the `data` folder. The academy creates a new one next time. Back it
  up first if you might want your progress back.

## 8. Troubleshooting

Find the message you see, then follow the steps under it.

### "node" is not recognized / "command not found: node"

The terminal cannot find Node.js. Usually it is only that the terminal was open during the
installation.

1. Close **every** terminal window and open a new one (part 4).
2. Type `node -v` again.
3. If it still fails, run the Node.js installer again (part 2), restart your computer, and try
   again.

### `node -v` shows a number lower than 26

You have an older Node.js. Install the **LTS** version from <https://nodejs.org> (part 2). Open a new
terminal and check again. If you see a warning that mentions `EBADENGINE` or an error such as
`Unknown file extension ".ts"`, this is the cause.

On Windows, you can see which copies of Node.js you have by typing `where node`. On macOS and Linux,
type `which node`. If the path points to an old copy, remove the old one or install the new one over
it.

### On Windows PowerShell: "running scripts is disabled on this system"

PowerShell is blocking `npm`. Use **Command Prompt** instead (open it with the `cmd` method in part
4), or run this once in PowerShell and then try again:

```
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

### `npm install` fails

Read the first red line (`npm error ...`) and match it to one of these.

**Network errors** (`ENOTFOUND`, `ETIMEDOUT`, `ECONNRESET`, `network`). Your computer could not
download a file.

- Check your internet connection and run `npm install` again. It is safe to repeat.
- On a work or school network, a firewall or proxy may block downloads. Ask the person who manages
  it to allow the npm registry (`registry.npmjs.org`) and `binaries.prisma.sh`, a site that one of
  the install steps uses.

**Permission errors** (`EACCES`, `EPERM`, "permission denied"). The terminal may not be allowed to
write in that folder.

- Move the academy folder to somewhere you own, such as Documents, and try again.
- Do not use `sudo` or "Run as administrator" to work around it. Do not keep the folder inside
  `Program Files` or another system folder.

**Native build errors** (messages that mention `node-gyp`, `gyp ERR!`, `better-sqlite3`, or
"compiler"). The academy stores your progress using a small database library, `better-sqlite3`. It
usually arrives ready to use. If it must be compiled on your computer, you need build tools:

- **Windows:** install "Visual Studio Build Tools" from Microsoft and, in its installer, select the
  **Desktop development with C++** workload. Also install Python 3 from <https://www.python.org>.
- **macOS:** in the terminal, run `xcode-select --install` and follow the window that opens.
- **Linux (Debian or Ubuntu):** run `sudo apt install build-essential python3`. On other
  distributions, install the equivalent "development tools" and Python 3.

After installing the tools, delete the `node_modules` folder inside the academy folder, then run
`npm install` again.

### "Port 4400 is already in use"

The academy printed this message and stopped:

```
Port 4400 is already in use. Another copy of the academy (or another program) may be running.
```

A **port** is like a numbered door that a program uses on your computer. Another program is using
door 4400, often an earlier copy of the academy that is still running in another terminal window.

1. If you have another terminal running the academy, switch to it and press Ctrl+C. Then run
   `npm start` again.
2. Otherwise, choose a different port. Set `ACADEMY_PORT` for one run:

   macOS, Linux, and other bash or zsh terminals:

   ```
   ACADEMY_PORT=4401 npm start
   ```

   Windows PowerShell:

   ```
   $env:ACADEMY_PORT=4401; npm start
   ```

   Windows Command Prompt:

   ```
   set "ACADEMY_PORT=4401" && npm start
   ```

3. Open `http://127.0.0.1:4401` (use the number you chose). Your progress is the same, because it
   is stored in the same `data` folder.

On Windows, the setting lasts until you close that terminal window.

### The page is blank, or says the academy has not been built

When you run `npm start`, the academy builds its web pages first. If you see this line in the
terminal, the build did not happen:

```
! The academy website has not been built yet. Run "npm start" (it builds first) or "npm run build".
```

1. Stop the academy (Ctrl+C).
2. Run `npm run build` and read any red error lines. Fix what they say (often a failed install: run
   `npm install` again).
3. Run `npm start` again.

Also check that you opened exactly `http://127.0.0.1:4400` (or `http://localhost:4400`). If a page
says the academy only answers requests addressed to one of those addresses, use the address it
shows. Press Ctrl+F5 (Windows, Linux) or Command+Shift+R (macOS) to reload without old data.

### Database errors

If the terminal says "The academy could not prepare its database", the database file may be damaged
or locked by another copy of the academy.

1. Stop every copy of the academy (Ctrl+C in each terminal).
2. **Back up** the `data` folder (copy it somewhere safe).
3. Delete the `data` folder.
4. Run `npm start`. The academy makes a fresh database. You start from the beginning, but the lessons
   are all there.

### Run or Submit says the sandbox failed

The academy runs your code in a small, closed-off helper program (the "sandbox"). If it always
fails with a message such as "Could not start the sandbox" or "The sandbox stopped unexpectedly",
security software (antivirus) may be blocking it.

- Restart the academy and try once more. Sometimes a first attempt fails because the computer is
  busy.
- In your security software, allow `node` and the academy folder. Do not turn the software off.
- If you cannot change the settings (a work or school computer), ask the person who manages the
  computer.

This is different from a message about your own code ("Not yet", "SyntaxError"). Those messages
mean the sandbox worked, and they tell you how to fix your program.

### Something else

Stop the academy, close the terminal, open a new terminal in the academy folder, and run
`npm start` again. Many problems go away after a fresh start. Your progress is saved in `data`, so
nothing is lost.
