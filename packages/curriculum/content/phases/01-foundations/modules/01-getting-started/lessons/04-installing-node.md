## Learn: What Node.js is

In lesson 1 you met JavaScript, the language Playwright tests are written in. JavaScript started out inside web browsers, as part of web pages. To run a JavaScript file on its own, your computer needs one more program.

**Node.js** is a program that runs JavaScript outside a web browser. You give it a file of JavaScript code, and it follows the instructions in that file, from top to bottom. It has no window: you start it from the terminal, and anything the code prints appears there.

Every Playwright test you write will be run by Node.js. This academy runs on Node.js too: the app you are reading now is a JavaScript program.

### npm

**npm** is a tool that is installed together with Node.js. Its name comes from "Node package manager". A **package** is a bundle of ready-made code that someone has written and shared, so that others can use it. Playwright is a package.

npm downloads packages from the internet into your project folder. If you started this academy yourself, you have already used npm: `npm install` and `npm start` are npm commands. Later in the course you will use it to add Playwright to a test project.

### Versions

Node.js regularly gets a new **version**: an improved release with a number, such as 26. Tools say which versions they work with. This academy needs Node.js 26 or newer.

## Learn: Install the LTS version

```callout tip
Already running this academy on your own computer? Then Node.js is probably installed already. Go to the next step and check before you install anything.
```

Node.js is free. Download it only from its official website, [https://nodejs.org](https://nodejs.org). Open the site in your browser and go to its download page.

The download page usually offers more than one version. Choose the one marked **LTS**, which stands for long-term support: it is stable and keeps getting fixes for a long time. The other versions are for people who want the newest features first.

### Windows

1. Choose the LTS version and download the Windows installer. Its file name ends in `.msi`.
2. Open the downloaded file. Click "Next" through each screen, keeping the choices that are already selected.
3. When Windows asks whether this app may make changes to your device, click "Yes".
4. When the installer has finished, click "Finish".

### macOS

1. Choose the LTS version and download the macOS installer. Its file name ends in `.pkg`.
2. Open the downloaded file and follow the steps, keeping the choices that are already selected.
3. When the installer asks for a password, type the one you use to log in to your Mac.
4. When the installer says the installation was successful, close it.

### Linux

Linux software stores often offer a Node.js version that is too old for this course. Instead, choose the LTS version and Linux on the download page. The page shows commands to copy into your terminal, one at a time.

### Open a new terminal

A terminal that was already open during the installation does not know about Node.js yet. After installing, close every terminal window and open a new one.

```callout note
Self-assessed. The academy cannot see your computer, so it cannot check whether the installation worked. The next step shows you how to check it yourself.
```

## Observe: Checking the installation

```callout note
Self-assessed. The academy cannot see your computer. You decide when you have done each step.
```

Two short commands tell you whether Node.js and npm are ready. Type them into your real terminal; they work the same on every system.

### `node -v`

Type `node -v` and press Enter. The `-v` is an argument that means "show the version". You should see a `v` followed by three numbers separated by dots, like this:

```text
v26.13.0
```

Your numbers may be different. What matters is the first number: it must be 26 or higher. If it is lower, for example `v20.11.1`, install the LTS version from the previous step to replace the old one.

`node --version` does the same. It is the long form: one dash with a short letter, or two dashes with a whole word.

### `npm -v`

Type `npm -v` and press Enter. You should see a version number without a `v`, such as:

```text
11.20.0
```

Again, your numbers may be different. If you see a number, npm is ready.

### When the terminal does not know the command

If Node.js is not installed, or the terminal cannot find it, you see a message like one of these instead of a number:

| System             | Message                                                         |
| ------------------ | --------------------------------------------------------------- |
| macOS              | `zsh: command not found: node`                                  |
| Linux              | `bash: node: command not found`, or `Command 'node' not found`  |
| Windows PowerShell | a red message that includes `The term 'node' is not recognized` |

Not yet working? Let's look at why. Work through these fixes in order, and run `node -v` again after each one:

1. Check the spelling: `node` is all lowercase, with a space before `-v`.
2. Close every terminal window and open a new one. This fixes the problem most of the time.
3. Check that the installer really finished. If you are not sure, run it again.
4. On Windows, restart your computer, then open a new terminal.

## Observe: Running a JavaScript file

```callout note
Self-assessed. The academy cannot see your computer. You decide when you have done each step.
```

Now let's write a one-line program, save it in a file, and ask Node.js to run it.

### 1. Write the file

Open a plain text editor: Notepad on Windows, TextEdit on macOS, or Text Editor on Linux. Type this line exactly:

```js example
console.log("Hello from Node.js!");
```

This line tells JavaScript to print the text between the quotes. Lesson 5 explains every part of it.

```callout warning
On macOS, TextEdit starts in a mode for formatted documents. Before you type, open the "Format" menu and choose "Make Plain Text". Then open the "Edit" menu, choose "Substitutions", and switch off "Smart Quotes". Smart quotes turn " into curly quotes, which JavaScript does not understand.
```

### 2. Save it

Save the file with the name `hello.js` in the `playwright-practice` folder that you created in your home folder in lesson 3. Its path is `~/playwright-practice/hello.js`.

On Windows, in Notepad's "Save as" window, set "Save as type" to "All files" before you type the name. Otherwise Notepad may save it as `hello.js.txt`. On macOS, if TextEdit asks whether to use the ending `.js` or `.txt`, choose `.js`.

### 3. Run it

In your terminal, go to the folder, then ask Node.js to run the file:

1. Type `cd ~/playwright-practice` and press Enter.
2. Type `ls` and check that `hello.js` is in the list. On Windows, `ls` shows a table; look for `hello.js` in the Name column.
3. Type `node hello.js` and press Enter.

The command is `node`, and its argument is the name of the file to run. You should see:

```text
Hello from Node.js!
```

That line is the actual result of your program, and it matches the expected result. Your first program ran on your own computer.

### If you see "Cannot find module"

If Node.js cannot find the file, it prints several lines. The important one starts with `Error:`:

```text
Error: Cannot find module '/Users/sam/hello.js'
```

The path in quotes is where Node.js looked: here, the terminal was in the home folder instead of `playwright-practice`. Run `pwd` and `ls` to check where you are and what is there. If `ls` shows `hello.js.txt`, rename the file to `hello.js`.

### The `>` prompt: Node.js interactive mode

If you type `node` on its own and press Enter, Node.js starts its **interactive mode**: instead of running a file, it waits for you to type JavaScript one line at a time. It is also called the REPL, short for "read, evaluate, print, loop". The prompt changes to `>`:

```text
Welcome to Node.js v26.13.0.
Type ".help" for more information.
> 2 + 3
5
> .exit
```

Here someone typed `2 + 3` after the `>`, and Node.js printed the answer, `5`. Then they typed `.exit` to leave. Pressing Ctrl and C together twice also leaves.

Interactive mode is handy for trying one line. It cannot run files: if you type `node hello.js` after the `>`, you get `Uncaught SyntaxError: Unexpected identifier 'hello'`. Leave interactive mode first, then run the command at the normal prompt.

## Guided practice: Check your setup

Four questions about Node.js and the commands you have seen. For the questions that ask for a command, type it exactly as you would type it in the terminal. You need 3 of the 4 right to pass.

```exercise
quiz-node-guided
```

## Review: Common problems

- "command not found" or "is not recognized": open a new terminal. If that does not help, run the installer again; on Windows, also restart your computer.
- The version is too old: `node -v` prints a first number below 26. Install the LTS version and open a new terminal.
- "Cannot find module": you are in a different folder, or the file has a different name. Check with `pwd` and `ls`.
- The file is called `hello.js.txt`: the editor added `.txt`. Switch on file extensions, as in lesson 2, and rename the file.
- `SyntaxError: Invalid or unexpected token` in a file that looks right: the editor turned your quotes into curly quotes. Switch off smart quotes and type the quotes again.
- The prompt is `>`: you are in interactive mode. Type `.exit` to go back to the normal prompt.
- The wrong dashes: `node -version`, with one dash, gives an error. Use `node -v` or `node --version`.

## Apply: Run your own file

```callout note
Self-assessed. The academy cannot see your computer. Work through the checklist on your own, and decide for yourself when each item is done.
```

Work through this checklist in your real terminal. If an item does not work, see the Review step.

1. `node -v` prints a version that starts with `v26` or a higher number.
2. `npm -v` prints a version number.
3. The file `hello.js` is in your `playwright-practice` folder, and `ls` shows it there.
4. `node hello.js` prints `Hello from Node.js!`.
5. Change the text between the quotes to your own name, save the file, and decide what the expected result is. Then run `node hello.js` again. Does the actual result match?
6. Type `node` to start interactive mode, type `10 + 5`, check the answer, and leave with `.exit`.

When all six work, your computer is ready to run JavaScript. In the next lesson you will write longer programs, right here on the lesson page.
