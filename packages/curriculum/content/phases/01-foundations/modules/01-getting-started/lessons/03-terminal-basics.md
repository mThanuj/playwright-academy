## Learn: What the terminal is

So far you have moved around your computer by clicking. Programmers and testers often type instructions as text instead. Playwright tests, for example, are started by typing a short instruction, and their results are printed as text.

A **terminal** is an app where you control your computer by typing text instead of clicking. You type an instruction, press Enter, and the computer prints its answer below. Then it waits for the next one.

Inside the terminal runs a **shell**: the program that reads what you type, carries it out, and shows you the result. Different systems use different shells. macOS uses one called zsh, many Linux systems use bash, and Windows uses PowerShell. This lesson points out where they differ.

### Commands and arguments

Each instruction you type is a **command**. For example, `pwd` is a command that prints the folder you are in.

Many commands need extra information to know exactly what to do. Each piece of extra information is an **argument**, typed after the command with a space in between. In `cd projects`, the command is `cd` ("change directory") and the argument is `projects`, the folder to go into.

### The prompt

When the shell is ready for your next command, it shows a **prompt**: a short piece of text at the start of the line, often ending in `$`, `%` or `>`. You type your command after it. The prompt often includes the current folder, so it tells you where you are. Here are some typical prompts for a user called `sam`:

| System             | Typical prompt         |
| ------------------ | ---------------------- |
| macOS (zsh)        | `sam@Sams-MacBook ~ %` |
| Linux (bash)       | `sam@laptop:~$`        |
| Windows PowerShell | `PS C:\Users\sam>`     |

Never type the prompt yourself. When this course shows a command such as `pwd`, type only `pwd` and press Enter.

### Opening a terminal

- Windows 11: press the Windows key, type `Terminal`, and press Enter. This opens Windows Terminal, which runs PowerShell.
- Windows 10: press the Windows key, type `PowerShell`, and press Enter.
- macOS: press Command and Space together to open Spotlight search, type `Terminal`, and press Enter. You can also find it in Finder, in Applications, then Utilities.
- Linux: on many systems, press Ctrl, Alt and T together. Otherwise, search for "Terminal" in your app menu.

A new terminal starts in your home folder. Open one now, or practise first in the practice terminal in step 3.

## Learn: Your first commands

Six commands are enough to find your way around, on every system:

| What it does                    | macOS and Linux | Windows PowerShell |
| ------------------------------- | --------------- | ------------------ |
| Print the folder you are in     | `pwd`           | `pwd`              |
| List what is inside this folder | `ls`            | `ls` (or `dir`)    |
| Go into a folder                | `cd projects`   | `cd projects`      |
| Go up to the parent folder      | `cd ..`         | `cd ..`            |
| Create a new folder             | `mkdir reports` | `mkdir reports`    |
| Clear the screen                | `clear`         | `clear` (or `cls`) |

### What each one does

- `pwd` stands for "print working directory". It prints the absolute path of your current folder, such as `/home/learner`.
- `ls` stands for "list". It prints the names of the files and folders in your current folder. Add a path as an argument to list a different folder, as in `ls projects`.
- `cd` stands for "change directory". It moves you into the folder you give as the argument. Any path works: a relative path such as `projects/playwright-practice`, an absolute path, or one of the shortcuts `..`, `.` and `~`.
- `cd ..` moves you up one level, into the parent folder.
- `mkdir` stands for "make directory". It creates a new, empty folder inside your current folder. It does not move you into it.
- `clear` wipes the screen so you can start fresh. It doesn't undo anything; your files and folders stay as they are.

When `cd` and `mkdir` work, macOS and Linux print nothing at all: no news is good news. You only see a message when something goes wrong.

### Differences on Windows

PowerShell understands all six commands, but it prints some results as small tables. For example, `pwd` prints a heading `Path`, a line of dashes, and then the path, such as `C:\Users\sam`. `ls` prints a table with columns for the date and size of each item, and `mkdir` prints a short table about the new folder.

Windows also has an older terminal program called Command Prompt. If you end up there, use `dir` instead of `ls`, `cd` on its own instead of `pwd`, and `cls` instead of `clear`. Opening PowerShell or Windows Terminal instead is the simpler choice.

## Observe: Try commands safely

Below is a practice terminal. It behaves like a real one, but it lives inside this page: nothing you type here touches your real computer, so you can't break anything. It uses the same practice folders as the folder tree in lesson 2, and it starts in the home folder, `/home/learner`.

Its prompt is `learner@academy:~ $`. The `~` is the shortcut for the home folder, so the prompt tells you where you are. It changes as you move around.

```widget
terminal-sim
```

Type each command below and press Enter. Check that you see the expected result before you move on.

1. `pwd` prints `/home/learner`.
2. `ls` prints `Documents/` and `projects/`. In this practice terminal, a `/` after a name means it is a folder. Real terminals often show folders in a different colour instead.
3. `cd projects`, then `pwd`, prints `/home/learner/projects`. Notice that the prompt changes too.
4. `ls` prints `playwright-practice/`.
5. `cd playwright-practice/tests`, then `ls`, prints `login.spec.js`. You moved down two levels with one command.
6. `cd ..`, then `pwd`, prints `/home/learner/projects/playwright-practice`: one level up.
7. `cd ~`, then `pwd`, prints `/home/learner`. You are home again.
8. `mkdir reports`, then `ls`, prints `Documents/`, `projects/` and `reports/`.
9. `cd documents`, with a small d. The terminal says it can't find it and suggests `Documents`. More about that in the Review step.
10. `clear` empties the screen, and `help` lists the commands this practice terminal knows.

Press the up arrow key to bring back a command you typed earlier. If you get lost, the "Reset" button puts the practice terminal back as it was at the start.

## Guided practice: Name that command

Four questions about the commands you tried in step 3. Type each command exactly as you would type it in the terminal. You need 3 of the 4 right to pass.

```exercise
quiz-terminal-guided
```

## Challenge: Where am I now?

This time, follow a short terminal session in your head and work out which folder you end up in. Work it out first, writing down the folder after each command if that helps. Afterwards, you can check your answer in the practice terminal in step 3.

In the session below, the first line starts with `#`. In the terminal, a line that starts with `#` is a comment: the shell ignores it. Here it tells you where the session starts.

```exercise
quiz-terminal-challenge
```

## Review: Common mistakes

### "No such file or directory"

This message means the terminal can't find the file or folder you named. If you type `cd tset` instead of `cd tests`, macOS shows `cd: no such file or directory: tset`, Linux shows `bash: cd: tset: No such file or directory`, and PowerShell shows a message that includes `Cannot find path`. There are three usual causes:

- A typo in the name. Check each letter.
- You are in a different folder than you think. Run `pwd` to see where you are and `ls` to see what is there.
- The name has a space in it (see below).

### Capital letters matter

On Linux, `Documents` and `documents` are two different names, so `cd documents` fails when the folder is called `Documents`. The practice terminal follows the same rule. macOS and Windows usually let it pass, but commands, JavaScript and many testing tools are strict about capital letters. Get into the habit of typing names exactly.

### Names with spaces need quotes

The shell uses spaces to separate the command from its arguments. So `cd My Files` looks like a command with two arguments, `My` and `Files`, and fails. Put quotes around a name that contains spaces: `cd "My Files"`. This works on macOS, Linux and Windows.

### Two keys that save you typing

- Tab completes names for you. In your real terminal, type the first few letters of a file or folder name, such as `cd Docu`, and press Tab. The shell fills in the rest, spelled correctly.
- The up arrow brings back the commands you typed before, one at a time. Press Enter to run one again, or change it first.

### Typing the prompt

If you copy a line such as `$ pwd` from a web page, leave out the `$` and the space after it. Type only the command.

## Apply: Use your real terminal

```callout note
Self-assessed. The academy cannot see your real terminal. You decide when you have done each step.
```

Now do it for real, and create a folder for the practice files you will write in the next lesson.

1. Open a terminal, as described in step 1.
2. Type `pwd` and press Enter. You should see your home folder, such as `/Users/sam` on macOS, `/home/sam` on Linux, or `C:\Users\sam` on Windows.
3. Type `ls` to see what is in your home folder. You will probably recognise folders such as Documents and Downloads.
4. Type `mkdir playwright-practice` to create a new folder in your home folder. If the terminal says that it already exists, that's fine: you made it before.
5. Type `ls` again and find `playwright-practice` in the list.
6. Type `cd playwright-practice`, then `pwd`. The path now ends with `playwright-practice`.
7. Type `cd ..` and `pwd` to go back up to your home folder.

On the practice computer, `playwright-practice` was inside a `projects` folder. On your own computer it is directly in your home folder, so its path is `~/playwright-practice`.
