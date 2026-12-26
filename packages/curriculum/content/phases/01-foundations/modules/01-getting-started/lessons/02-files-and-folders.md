## Learn: Files and file names

Everything on your computer is stored in files: your photos, your documents, and the code of every program you use. Automated tests are files too.

A **file** is one piece of stored information with a name, such as a letter you wrote or a photo. Files stay on your computer when you switch it off.

Every file has a **file name**, such as `notes.txt`. Most file names end with a dot and a few letters. That ending is the **file extension**, and it tells you and your computer what kind of content the file holds.

| File name       | Extension | What it holds                        |
| --------------- | --------- | ------------------------------------ |
| `notes.txt`     | `.txt`    | plain text                           |
| `photo.jpg`     | `.jpg`    | a picture                            |
| `package.json`  | `.json`   | data written in a format called JSON |
| `login.spec.js` | `.js`     | JavaScript code                      |

The extension is only the part after the last dot. In `login.spec.js` the extension is `.js`, and `.spec` is part of the name. Many teams put `.spec` in the names of their test files. It is short for "specification": a description of how something should behave.

### Seeing file extensions

Windows hides file extensions unless you ask to see them, so `notes.txt` appears as `notes`. macOS hides some of them too. People who write code always switch extensions on, and so should you:

- Windows 11: open File Explorer, click "View", then "Show", then tick "File name extensions".
- Windows 10: open File Explorer, open the "View" tab, and tick "File name extensions".
- macOS: in Finder, open the "Finder" menu, choose "Settings" (or "Preferences"), then "Advanced", and tick "Show all filename extensions".
- Linux: most file managers show extensions already.

```callout warning
With extensions hidden, you can end up with a file called `hello.js.txt` by mistake. It looks like `hello.js`, but it is a text file, and Node.js (which you will meet in lesson 4) cannot find it. Switch extensions on now to avoid that surprise later.
```

## Learn: Folders and the folder tree

A **folder** is a container with a name that holds files and other folders. Your computer uses folders to keep files organised, the way a cupboard has shelves and boxes. Programmers often say **directory** instead of folder. The two words mean the same thing.

When a folder holds another folder, the outer one is the **parent folder** of the inner one. Because folders can sit inside folders, which sit inside other folders, the whole arrangement forms a **folder tree**: one folder at the top, with branches spreading out below it.

Every person who uses a computer has a **home folder**: their own personal folder, where folders such as Documents and Downloads live. In this course we use a small practice computer with one user, called `learner`. Here is that user's home folder and everything in it:

```diagram
folder-tree
```

Try it: click any file or folder in the tree to select it. Below the tree you see where the item lives; the next step explains how to read that. Clicking a folder also closes it, or opens it again. With a keyboard, use the Up and Down arrow keys to move, Right to open a folder and Left to close it.

In words:

- The home folder, `/home/learner/` at the top, holds two folders: `Documents` and `projects`. In the tree, a `/` after a name marks a folder.
- `Documents` holds one file, `notes.txt`.
- `projects` holds a folder called `playwright-practice`, which holds a file, `package.json`, and a folder, `tests`.
- `tests` holds one file, `login.spec.js`.

So the parent folder of `tests` is `playwright-practice`, and the parent folder of `playwright-practice` is `projects`.

### The very top of the tree

On macOS and Linux, every folder on the computer is inside one big tree. The folder at the very top is called the **root folder**, and it is written as a single `/`. The practice home folder sits inside a folder called `home`, which sits inside the root folder.

Windows works a little differently: each drive has its own tree, and the top of each tree is a drive letter followed by `:\`. Most Windows computers keep everything on the `C:\` drive.

## Learn: Paths

A **path** is the address of a file or folder. It lists the folders you pass through to reach it, with a separator between the names.

### Absolute paths

An **absolute path** starts at the very top of the tree and names every folder on the way down. Here is the absolute path to `notes.txt` on the practice computer:

```text
/home/learner/Documents/notes.txt
```

Read it from left to right: start at the root folder `/`, go into `home`, then `learner`, then `Documents`, and there is the file `notes.txt`. Because an absolute path starts at the top, it points to the same place no matter which folder you are in.

### Windows, macOS and Linux

The separator is different on Windows. macOS and Linux use a forward slash `/`, and Windows uses a backslash `\`. Windows paths also start with a drive letter. Here is the same file for a user called `sam` on each system:

| System  | Home folder    | Path to `notes.txt` in Documents   |
| ------- | -------------- | ---------------------------------- |
| macOS   | `/Users/sam`   | `/Users/sam/Documents/notes.txt`   |
| Linux   | `/home/sam`    | `/home/sam/Documents/notes.txt`    |
| Windows | `C:\Users\sam` | `C:\Users\sam\Documents\notes.txt` |

Node.js, Playwright and PowerShell also understand `/` on Windows, so most code uses forward slashes on every system.

### Relative paths

You are always working in one folder at a time, called the **current folder** (or working directory). A **relative path** starts from the current folder instead of from the top. It is shorter, but it only works from that folder.

For example, if your current folder is `/home/learner/projects`, then the relative path `playwright-practice/package.json` means `/home/learner/projects/playwright-practice/package.json`. A relative path never starts with `/` or a drive letter.

Think of an absolute path as a full postal address, and a relative path as directions such as "from here, go through the second door".

### Three shortcuts: `.`, `..` and `~`

| Shortcut | Means                           | Example, from `/home/learner/projects/playwright-practice` |
| -------- | ------------------------------- | ---------------------------------------------------------- |
| `.`      | this folder                     | `./package.json` is the same as `package.json`             |
| `..`     | the parent folder, one level up | `..` means `/home/learner/projects`                        |
| `~`      | your home folder                | `~/Documents` means `/home/learner/Documents`              |

You can chain them: `../..` goes up two levels. From the `tests` folder, `../package.json` means "go up to `playwright-practice`, and there is `package.json`".

## Observe: A test project's folders

Here is the `playwright-practice` test project from the practice tree, drawn as text:

```text
playwright-practice/
├── package.json
└── tests/
    └── login.spec.js
```

- `playwright-practice` is the project folder. Everything that belongs to this test project lives inside it.
- `package.json` describes the project: its name, and the tools it needs. In a Playwright project, Playwright is listed there.
- `tests` is the folder for the test files.
- `login.spec.js` is a test file. Its name tells you that it holds tests for the login page, written in JavaScript.

### One file, three paths

The same file can be described in several ways, depending on where you start:

| Starting from                            | Path to `login.spec.js`                                          |
| ---------------------------------------- | ---------------------------------------------------------------- |
| anywhere (absolute)                      | `/home/learner/projects/playwright-practice/tests/login.spec.js` |
| the project folder `playwright-practice` | `tests/login.spec.js`                                            |
| the `tests` folder                       | `login.spec.js`                                                  |

And from inside `tests`, the path to `package.json` is `../package.json`: up one level, then the file.

### Why testers care about paths

When a test fails, the test report tells you where. It shows something like `tests/login.spec.js:7`: a relative path from the project folder, then a colon and the line number. To fix the problem, you need to find that file, so reading paths is an everyday skill.

Go back to the folder tree in step 2 and click `login.spec.js`. Compare the path it shows with the table above.

## Guided practice: Files, folders and absolute paths

Three questions about what you have learned so far. You need 2 of the 3 right to pass.

```exercise
quiz-files-guided
```

## Challenge: Path puzzles

Now type the paths yourself. These are the same practice folders as in the tree, so you can use the tree in step 2 to check your thinking. Use `/` between names, as the practice computer does. Both answers must be right to pass.

```exercise
quiz-files-challenge
```

## Review: Common mistakes

- Mixing up `/` and `\`. macOS and Linux only use `/`. Windows uses `\`, but most tools also accept `/`.
- Starting a relative path with `/`. That turns it into an absolute path that begins at the root folder: `/tests/login.spec.js` means a `tests` folder at the very top of the computer, which is not what you meant.
- Forgetting that `..` goes up exactly one level. To go up two levels, write `../..`.
- Hidden file extensions. A file that looks like `notes.txt` may really be `notes.txt.txt`. Switch extensions on so you can see the full name.
- Changing capital letters. On Linux, `Documents` and `documents` are two different folders. macOS and Windows usually treat them as the same, but many tools and servers don't, so always copy names exactly, capital letters included.
- Spaces in names. Names such as `My Files` are allowed, but they need extra care in the terminal, as you will see in the next lesson. That is why project folders usually use dashes instead, like `playwright-practice`.

## Apply: Explore your own computer

```callout note
Self-assessed. The academy cannot see your computer. You decide when you have done each step.
```

1. Open your computer's file manager. On Windows that is File Explorer (press the Windows key and E together). On macOS it is Finder. On Linux it is usually called Files.
2. Switch file extensions on, using the steps from step 1 of this lesson.
3. Find your home folder and write down its absolute path.
   - Windows: in File Explorer, open "This PC", then "Local Disk (C:)", then "Users", then the folder with your user name. Click the address bar at the top to see the full path, such as `C:\Users\sam`.
   - macOS: in Finder, open the "Go" menu and choose "Home". Then choose "Show Path Bar" from the "View" menu. The bar at the bottom shows the folders above your home folder, such as Macintosh HD > Users > sam, which is the path `/Users/sam`.
   - Linux: the Files app opens in your home folder. Press Ctrl and L together to see its path, such as `/home/sam` (some versions show `~`).
4. Find any file in your Documents or Downloads folder. Write down its absolute path, then its relative path from your home folder.
5. Which folder is the parent folder of your Downloads folder? Check your answer in the file manager.
