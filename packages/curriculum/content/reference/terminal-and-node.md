## Terminal commands

Type the command after the prompt and press Enter. Never type the prompt itself.

| What it does                   | macOS and Linux | Windows PowerShell |
| ------------------------------ | --------------- | ------------------ |
| Print the folder you are in    | `pwd`           | `pwd`              |
| List what is in this folder    | `ls`            | `ls` or `dir`      |
| List what is in another folder | `ls projects`   | `ls projects`      |
| Go into a folder               | `cd projects`   | `cd projects`      |
| Go up to the parent folder     | `cd ..`         | `cd ..`            |
| Go to your home folder         | `cd ~`          | `cd ~`             |
| Create a new folder            | `mkdir reports` | `mkdir reports`    |
| Clear the screen               | `clear`         | `clear` or `cls`   |

- When `cd` and `mkdir` work on macOS and Linux, they print nothing.
- PowerShell prints some results as small tables, for example a `Path` heading above the folder that `pwd` prints.
- In the older Windows Command Prompt, use `dir` to list, `cd` on its own to print the folder you are in, and `cls` to clear.
- Put quotes around names that contain spaces: `cd "My Files"`.

## Paths

A path is the address of a file or folder. An absolute path starts at the top of the tree; a relative path starts from the folder you are in.

| Write this         | It means                                                    |
| ------------------ | ----------------------------------------------------------- |
| `/` at the start   | macOS and Linux: the root folder, the top of the whole tree |
| `C:\` at the start | Windows: the top of the C drive                             |
| `.`                | this folder                                                 |
| `..`               | the parent folder, one level up                             |
| `../..`            | two levels up                                               |
| `~`                | your home folder                                            |

| System  | Separator | Home folder    | Example absolute path              |
| ------- | --------- | -------------- | ---------------------------------- |
| macOS   | `/`       | `/Users/sam`   | `/Users/sam/Documents/notes.txt`   |
| Linux   | `/`       | `/home/sam`    | `/home/sam/Documents/notes.txt`    |
| Windows | `\`       | `C:\Users\sam` | `C:\Users\sam\Documents\notes.txt` |

Examples from the practice computer, if you are in `/home/learner/projects`:

- `playwright-practice/package.json` means `/home/learner/projects/playwright-practice/package.json`.
- `..` means `/home/learner`.
- `../Documents/notes.txt` means `/home/learner/Documents/notes.txt`.

On Linux, and in most tools, capital letters matter: `Documents` and `documents` are different names.

## Node.js commands

| Command          | What it does                                        | Example output                 |
| ---------------- | --------------------------------------------------- | ------------------------------ |
| `node -v`        | Prints the installed Node.js version                | `v26.13.0`                     |
| `node --version` | The same, written in full                           | `v26.13.0`                     |
| `npm -v`         | Prints the installed npm version                    | `11.20.0`                      |
| `node hello.js`  | Runs the file `hello.js` from the folder you are in | whatever the program prints    |
| `node`           | Starts interactive mode, with a `>` prompt          | `Welcome to Node.js v26.13.0.` |

Your version numbers may be different. This academy needs Node.js 26 or newer.

To leave interactive mode, type `.exit` and press Enter, or press Ctrl and C together twice. You cannot run `node hello.js` from the `>` prompt: leave interactive mode first.

## Keyboard tips

- Tab: type the first letters of a file or folder name, then press Tab, and the shell completes the name.
- Up arrow (↑): brings back the commands you typed before, one at a time. Down arrow (↓) goes forward again.
- Ctrl+C: stops the command or program that is running. Use it when a program does not finish. This is Ctrl on macOS too, not Command.
- Copy and paste: on macOS, Command+C and Command+V. In Windows Terminal, select text and press Ctrl+C to copy, and Ctrl+V to paste. In most Linux terminals, Ctrl+Shift+C and Ctrl+Shift+V.

## "command not found" checklist

The terminal says it does not know your command. On macOS you see `zsh: command not found: node`, on Linux `bash: node: command not found`, and in PowerShell a red message that includes `is not recognized`. Check these in order:

1. Spelling and capital letters: commands are lowercase, such as `node`, not `Node`.
2. Did you type the prompt? Leave out `$`, `%` or `>` from the start of the line.
3. Is the program installed? For Node.js, install the LTS version from the Node.js website.
4. Did you open a new terminal after installing? A terminal that was open during the installation does not know about the new program.
5. On Windows, restart your computer, then open a new terminal.
6. Is the prompt `>`? Then you are in Node.js interactive mode, which only understands JavaScript. Type `.exit` first.
7. In the academy's practice terminal, type `help` to see the commands it knows.

## "No such file or directory" checklist

The terminal or Node.js cannot find a file or folder you named. Node.js says `Cannot find module` and shows the path where it looked.

1. Run `pwd`: are you in the folder you think you are in?
2. Run `ls`: is the file or folder there?
3. Check the spelling and the capital letters of the name.
4. Put quotes around names that contain spaces.
5. Check for a hidden extension: `hello.js` may really be `hello.js.txt`. The terminal always shows the full name.
