Every term that the lessons introduce in bold, in alphabetical order. Each entry gives a short explanation and a small example.

## A

### Absolute path

A path that starts at the very top of the folder tree and names every folder on the way down. It points to the same place, whichever folder you are in. Example: `/home/learner/Documents/notes.txt`, or `C:\Users\sam\Documents\notes.txt` on Windows.

### Actual result

What really happens when you try something. A test compares it with the expected result. Example: "The page says 'Something went wrong'."

### Argument

Extra information typed after a command, separated by a space, that tells the command exactly what to do. Example: in `cd projects`, the argument is `projects`.

## B

### Browser

A program for visiting websites. Example: Chrome, Edge, Firefox and Safari are browsers.

### Bug

Another word for a defect: a mistake in a program that makes it behave in the wrong way. See Defect.

## C

### Code

The text of a program, written in a programming language. Example: `console.log("Hello");` is one line of JavaScript code.

### Command

An instruction that you type into a terminal. Example: `pwd` is the command that prints the folder you are in.

### Comment

A note in the code for the people who read it. The computer skips it. In JavaScript, a comment starts with `//`. Example: `// check the login page`.

### Console

The place where a program's printed text appears: the terminal when you use Node.js, or the Output box in the academy. Example: `console.log("Hi");` prints `Hi` in the console.

### Curly quotes

The slanted quotes `“` and `”` that word processors use. JavaScript does not understand them and stops with a SyntaxError. Use the straight quotes `"` and `'` from your keyboard instead.

### Current folder

The folder you are working in right now, also called the working directory. Relative paths start from it. Example: `pwd` prints the current folder, such as `/home/learner`.

## D

### Defect

A mistake in a program that makes it behave in the wrong way, also called a bug. Example: the login page shows "Something went wrong" after a correct password.

### Developer

A person who writes programs. When a tester describes a defect, a developer finds the mistake in the code and fixes it.

### Directory

Another word for a folder. Example: `mkdir` means "make directory": it creates a folder.

## E

### Error message

A short description that JavaScript shows when it cannot run your code: an error name, a message, and the line where the problem is. Example: `ReferenceError: consol is not defined`.

### Expected result

What should happen, decided before you try something. A test compares it with the actual result. Example: "After logging in, I see 'Welcome, Sam'."

## F

### File

One piece of stored information with a name, such as a document, a photo or a program's code. Example: `notes.txt`.

### File extension

The part of a file name after the last dot. It tells you what kind of content the file holds. Example: in `login.spec.js`, the extension is `.js`, which means JavaScript.

### File name

The name of a file, including its extension. Example: `package.json`.

### Folder

A named container that holds files and other folders. Also called a directory. Example: the `tests` folder holds `login.spec.js`.

### Folder tree

The way folders inside folders form a tree, with one folder at the top and branches below it. Example: `learner` holds `projects`, which holds `playwright-practice`.

## H

### Home folder

Your own personal folder on the computer, where folders such as Documents live. Its shortcut is `~`. Example: `/Users/sam` on macOS, `/home/sam` on Linux, `C:\Users\sam` on Windows.

## I

### Interactive mode

The mode Node.js starts in when you type `node` on its own. It shows a `>` prompt and runs each line of JavaScript as you type it. Also called the REPL. Example: type `2 + 3` and it prints `5`; type `.exit` to leave.

## J

### JavaScript

The programming language used in this course and in Playwright tests. Example: `console.log("Hello, Playwright!");`.

## L

### LTS

Short for long-term support: the version of Node.js that is stable and keeps getting fixes for a long time. Install the LTS version.

## N

### Node.js

A program that runs JavaScript outside a web browser, started from the terminal. Example: `node hello.js` runs the file `hello.js`.

### npm

A tool that is installed together with Node.js. It downloads packages and adds them to your project. Example: `npm -v` prints its version.

### Number

A value written without quotes, which JavaScript can calculate with. Example: `console.log(2 + 3);` prints `5`.

## P

### Package

A bundle of ready-made code that someone has written and shared, so that others can use it. Example: Playwright is a package, installed with npm.

### Parent folder

The folder that contains another folder, one level up. Its shortcut is `..`. Example: the parent folder of `tests` is `playwright-practice`.

### Path

The address of a file or folder: the folders you pass through to reach it, with a separator between the names. Example: `projects/playwright-practice/package.json`.

### Playwright

A free tool for automating tests of websites. A Playwright test opens a real browser, visits pages, clicks and types, and checks what the page shows.

### Program

A list of instructions that a computer follows, in order. Example: a browser, a calculator app and an automated test are all programs.

### Programming language

A set of words and symbols with strict rules, used to write programs. Example: JavaScript.

### Prompt

The text the shell shows when it is ready for your next command. Do not type it yourself. Example: `sam@laptop:~$` on Linux, or `PS C:\Users\sam>` in PowerShell.

## R

### ReferenceError

An error that means JavaScript met a name it does not know, often because of a typo or a wrong capital letter. Example: `Console.log("Hi");` causes `ReferenceError: Console is not defined`.

### Relative path

A path that starts from the current folder instead of from the top of the tree. Example: from `/home/learner/projects`, `playwright-practice/package.json`.

### REPL

Short for "read, evaluate, print, loop". Another name for Node.js interactive mode. See Interactive mode.

### Root folder

The folder at the very top of the whole tree on macOS and Linux, written as `/`. Windows has a top folder for each drive instead, such as `C:\`.

### Run

To start a program, so that the computer follows its instructions from the first to the last. Example: `node hello.js` runs the file `hello.js`.

## S

### Shell

The program inside the terminal that reads your commands, carries them out and shows the result. Example: zsh on macOS, bash on many Linux systems, PowerShell on Windows.

### Statement

One complete instruction in a program. In JavaScript, it usually ends with `;`. Example: `console.log("Login");`.

### String

A piece of text in quotes. JavaScript prints it exactly as written, without the quotes. Example: `"2 + 3"` is a string, so `console.log("2 + 3");` prints `2 + 3`.

### SyntaxError

An error that means the code breaks the writing rules of JavaScript, so it cannot run at all. Example: `console.log("Hello);` is missing its closing quote and causes `SyntaxError: Invalid or unexpected token`.

## T

### Terminal

An app where you control your computer by typing commands instead of clicking. Example: Windows Terminal, or Terminal on macOS.

### Test

A check that compares the expected result with the actual result. If they match, the test passes; if not, it fails.

### Test automation

Writing a program that carries out tests for you: it does the steps, compares results and reports what passed and failed. Example: a Playwright test.

### Test report

A summary of a test run that lists every test and whether it passed or failed. Example: "Login page shows the title: PASSED".

### Token

A small piece of code, such as a word, a bracket or a string. Error messages mention tokens when JavaScript cannot read a line. Example: `SyntaxError: Invalid or unexpected token`.

## V

### Version

A numbered release of a program. Newer versions add features and fix problems. Example: `node -v` prints a version such as `v26.13.0`.

## W

### Working directory

Another name for the current folder. `pwd` stands for "print working directory". See Current folder.
