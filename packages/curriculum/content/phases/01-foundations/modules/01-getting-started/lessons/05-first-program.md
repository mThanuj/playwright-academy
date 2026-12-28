## Learn: Statements and console.log

In lesson 4 you saw how to run a one-line program on your own computer. In this lesson you will write programs yourself, right here on the page. Most code boxes in this lesson have a "Run example" button that runs the code safely and shows what it prints.

### Statements

A program is made of statements. A **statement** is one complete instruction, such as "print this line". Most statements fit on one line, and JavaScript runs them one at a time, from the top of the program to the bottom.

Here is a program with three statements. Click "Run example" below it:

```js runnable
console.log("Open the login page");
console.log("Type the email address");
console.log("Click Log in");
```

The output is three lines, in the same order as the statements:

```text
Open the login page
Type the email address
Click Log in
```

Change the order of the statements, and the order of the lines changes too.

### The parts of console.log

Every statement in that program has the same shape. Here is what each part means:

- `console` is the **console**: the place where a program's printed text appears. When you run a file with Node.js, that is your terminal. On this page, it is the Output box below the code.
- `.log` means "write a line in the console". Together, `console.log` is the instruction "print a line".
- The round brackets `(` and `)`, also called parentheses, hold the thing to print. Every `(` needs a matching `)`.
- The semicolon `;` marks the end of the statement, the way a full stop ends a sentence. JavaScript can often manage without it, but this course always writes it, so that you can always see where a statement ends.

Printing is the simplest way to see what a program is doing, and test reports are made of printed lines like these.

## Observe: Printing text and numbers

Run each example and compare what you see with the notes below it. Before you click "Run example", try to predict the output. Comparing your expected result with the actual result is exactly what a tester does.

### Text

```js runnable
console.log("Hello, Playwright!");
```

This prints `Hello, Playwright!`. A piece of text in quotes is called a **string**. The quotes tell JavaScript where the text starts and ends, and that it is text, not code. The quotes themselves are not printed.

### Numbers

```js runnable
console.log(42);
```

This prints `42`. A **number** is written without quotes. JavaScript understands numbers as values that it can calculate with, not as text.

### Text that looks like a sum

Here is the most important pair in this lesson. The two statements look almost alike:

```js runnable
console.log("2 + 3");
console.log(2 + 3);
```

The output is:

```text
2 + 3
5
```

The first statement prints a string. Everything inside the quotes is text, so JavaScript prints it exactly as written and does not do the sum. The second statement has no quotes, so `2 + 3` is a calculation: JavaScript works it out first and prints the result, `5`.

### Single or double quotes

You can write a string with double quotes `"` or with single quotes `'`. Both work in the same way:

```js runnable
console.log("Double quotes work.");
console.log('Single quotes work too.');
console.log("It's a pass");
```

The output is:

```text
Double quotes work.
Single quotes work too.
It's a pass
```

The rule is that both ends of a string use the same kind of quote. The third line shows one reason to choose double quotes: the text contains an apostrophe, which is the same character as a single quote. Inside double quotes, it is ordinary text. This course uses double quotes for strings.

## Learn: Comments

In lesson 1 you saw comments in the Playwright test: notes for the people who read the code. In JavaScript, a comment starts with two slashes, `//`. Everything after `//` on that line is skipped when the program runs.

```js runnable
// This program prints two lines.
console.log("This line runs.");
// console.log("This line does not run.");
console.log("This line runs too."); // a comment can also follow code
```

The output is:

```text
This line runs.
This line runs too.
```

The first line is a note, so it does nothing. The third line looks like a statement, but it starts with `//`, so the whole line is a comment and prints nothing. On the last line, the code before `//` runs, and the note after it is skipped.

### What comments are for

- Explaining why the code does something, for the next person who reads it. That person is often you, a few weeks later.
- Leaving instructions. The starter code in the exercises later in this lesson uses comments to tell you what to write.
- Switching a line off for a moment without deleting it. Putting `//` in front of a statement is called commenting it out.

## Learn: Reading error messages

Every programmer sometimes types something JavaScript cannot understand. That is normal, not a failure. When it happens, JavaScript stops and shows an **error message**: a short description of what went wrong and where.

### A missing quote

Run this example. It has a mistake on purpose: the closing quote is missing.

```js runnable
console.log("Hello);
```

Instead of output, you see an error message in red, a plain-English explanation from the academy, and a line number. The message is:

```text
SyntaxError: Invalid or unexpected token
```

Read it in three parts:

1. The error name, before the colon: `SyntaxError`. It tells you what kind of problem it is. A **SyntaxError** means the code breaks the writing rules of JavaScript, so JavaScript cannot even start. Nothing is printed, not even from earlier lines.
2. The message, after the colon: `Invalid or unexpected token`. It describes what JavaScript noticed. A **token** is a small piece of code, such as a word, a bracket or a string. Here, the string never ends, so JavaScript cannot make sense of the line.
3. The line number: "on line 1". It tells you where to look. Sometimes the real mistake is on the line before, so check that one too.

### A misspelled name

This program has a different mistake, on line 2:

```js runnable
console.log("Before the mistake");
consol.log("Hi");
```

This time, the first line is printed, and then the program stops with:

```text
ReferenceError: consol is not defined
```

A **ReferenceError** means JavaScript met a name it does not know. The writing rules were fine, so the program started, ran line 1, and stopped when it reached the unknown name on line 2. The message names the problem exactly: `consol` should be `console`.

### The same errors in a terminal

When you run a file with Node.js, the error message contains the same parts, with a few more lines around them. Here is the start of what the terminal shows for the second example, saved as `hello.js`:

```text
Before the mistake
/Users/sam/playwright-practice/hello.js:2
consol.log("Hi");
^

ReferenceError: consol is not defined
    at Object.<anonymous> (/Users/sam/playwright-practice/hello.js:2:1)
```

First comes the line the program printed before it stopped. Then the path of the file, a colon and the line number. Below it is a copy of that line, with a `^` under the place where the problem is. Then come the error name and the message. Below them, Node.js prints several lines that start with `at` (only the first is shown here); you can ignore those for now.

### Fixing errors

Fix one error at a time: read the name, the message and the line, change one thing, and run the program again. A new error after a fix often means progress, because JavaScript got further than before.

## Guided practice: Your first program

Time to write your own program. The exercise editor already contains a comment that describes the task. Write your statement on the empty line below it.

Click "Run" as often as you like to see what your program prints. When the output matches the task exactly, click "Submit" to have it checked. If you are stuck, "Show hint" gives you a hint, one at a time.

```exercise
js-first-program-01
```

## Guided practice: Predict the output

Now read programs instead of writing them. For each one, work out what it prints without running it. When a question asks what is printed, type each printed line on its own line, without quotes. You need 3 of the 4 right to pass.

```exercise
quiz-first-program
```

## Challenge: A test report header

This exercise has less help. You will print a header like the ones at the top of test reports. Plan the three lines first, then write one statement for each line.

Use "Run" to compare your output with the task, line by line, before you submit. Check the spaces, the capital letters and the number of `=` signs.

```exercise
js-first-program-02
```

## Review: Common mistakes

Almost everyone makes these mistakes in their first programs. Here is what each one looks like:

| Mistake                  | Example                             | What you see                                     |
| ------------------------ | ----------------------------------- | ------------------------------------------------ |
| A missing quote          | `console.log("Hello);`              | `SyntaxError: Invalid or unexpected token`       |
| Curly quotes             | `console.log(“Hello”);`             | `SyntaxError: Invalid or unexpected token`       |
| A capital C              | `Console.log("Hello");`             | `ReferenceError: Console is not defined`         |
| A missing `)`            | `console.log("Hello";`              | `SyntaxError: missing ) after argument list`     |
| A typo inside the string | `console.log("Helo, Playwright!");` | No error: the program prints `Helo, Playwright!` |

- Curly quotes come from word processors and some websites, which turn `"` into `“` and `”`. JavaScript only understands the straight quotes you type on your keyboard. If you copy code from a document, type the quotes again.
- Capital letters matter. JavaScript knows `console`, all in lowercase. `Console` is a different name, and JavaScript does not know it.
- Count your brackets. Every `(` needs a matching `)` before the `;`.
- Typos in strings do not cause errors. JavaScript prints whatever is inside the quotes, so the program runs and prints the wrong text. Only comparing the actual output with the expected output catches this. That is why the exercises compare your output exactly, and why testers compare every detail.

## Apply: Print a test result summary

This last exercise puts it all together, with no step-by-step help. Plan the lines, write the statements, and compare your output with the task before you submit.

```exercise
js-first-program-03
```

```callout note
Optional and self-assessed: once you have passed, run the same program on your own computer. Save your code as `summary.js` in your `playwright-practice` folder, go to that folder in the terminal, and type `node summary.js`. The academy cannot see your computer, so compare the output with the task yourself.
```

You have finished the Getting started module. You can now find your way around files, folders and the terminal, and you have written and run your first programs. The module assessment checks all of it, with no hints, and you can take it as often as you like.
