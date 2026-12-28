## Learn: What a program is

Welcome to Playwright Academy. This course starts from zero: you don't need to know anything about programming or testing. Every new word is explained when it first appears.

A computer never decides anything on its own: it follows instructions. A **program** is a list of instructions that a computer follows, in order. A calculator app is a program: one instruction says "show the number buttons", another says "when someone presses =, show the result".

Every app on your phone is a program, and so is every app on your computer.

### Code and programming languages

People write programs as text, in a **programming language**: words and symbols with strict rules, so that the computer understands exactly what is meant. The text of a program is called **code**.

In this course you will write code in a programming language called **JavaScript**. It is one of the most widely used languages, and Playwright tests are written in it.

When you **run** a program, the computer follows its instructions, from the first to the last. You will run your first program in lesson 4.

### Computers follow instructions exactly

A computer does exactly what the code says, even when the code has a mistake in it. If you misspell a word, it doesn't guess what you meant: it stops and shows a message about the problem. That is strict, but useful: a program does the same thing every time you run it, which is what makes automated testing possible.

## Learn: What software testing is

People make mistakes, and testing is how we find them before the people using the program do.

A **test** is a check that compares what a program should do with what it really does. Every test has two halves:

- The **expected result** is what should happen. For example: "After I log in with a correct email address and password, I see my account page with the words 'Welcome, Sam'."
- The **actual result** is what really happens when you try it. For example: "I see the message 'Something went wrong'."

When the actual result matches the expected result, the test passes. When they are different, the test fails, and you have probably found a **defect**: a mistake in a program that makes it behave in the wrong way. Most people call a defect a **bug**.

### An example

Here is how a tester might write down two checks of a login page:

| What I did                                  | Expected result                                                     | Actual result                        | Passed? |
| ------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------ | ------- |
| Opened the login page                       | The page shows an Email field, a Password field and a Log in button | The same                             | Yes     |
| Logged in with a correct email and password | The account page says "Welcome, Sam"                                | The page says "Something went wrong" | No      |

The second row is a defect. The tester describes what they did, what they expected and what actually happened, so that a **developer**, one of the people who write the program, can find the mistake and fix it.

```callout tip
Decide the expected result before you try something. If you only look at what happens and then decide whether it seems fine, a problem can slip past you.
```

## Learn: What test automation and Playwright are

A **browser** is a program for visiting websites, such as Chrome, Edge, Firefox or Safari.

Checking a login page by hand takes a minute. Checking it after every change, in several browsers, takes hours, and tired people skip steps and miss things.

**Test automation** means writing a program that carries out tests for you. The program does the steps, compares each actual result with the expected result, and reports which tests passed and which failed.

### Why teams automate

- It is fast: hundreds of checks in the time a person needs for a few.
- It is repeatable: the same steps, in the same way, every time.
- It protects what already works: running the tests on every new version shows quickly if a change broke something.
- It frees people for the work computers can't do, such as noticing that something feels confusing.

### What automation cannot do

An automated test checks exactly what you tell it to check. It cannot decide whether a design looks pleasant, and it won't notice a problem nobody wrote a check for. Good testing combines automated checks with human judgement.

### Playwright

**Playwright** is a free tool for automating tests of websites. A Playwright test is a JavaScript program that opens a real browser and uses a website the way a person would: it visits pages, clicks buttons and types into fields. Then it checks that the page shows what you expect.

When the tests finish, Playwright gives you a **test report**: a summary that lists every test and whether it passed or failed. When a test fails, the report shows which check failed and what the page showed instead.

## Observe: What a Playwright test looks like

Here is a complete Playwright test for a login page. You are not expected to understand every symbol yet: you will learn each part later in the course. For now, read the note at the end of each line.

Everything after `//` on a line is a **comment**: a note for the people reading the code. The computer skips comments completely.

```js example
import { test, expect } from '@playwright/test'; // load Playwright's test tools

test('a user can log in', async ({ page }) => { // a test, with a name that says what it checks
  await page.goto('https://example.com/login'); // open the login page
  await page.getByLabel('Email').fill('sam@example.com'); // type an email address
  await page.getByLabel('Password').fill('a-secret-password'); // type a password
  await page.getByRole('button', { name: 'Log in' }).click(); // click the Log in button
  await expect(page.getByText('Welcome, Sam')).toBeVisible(); // check: is the expected text on the page?
}); // the end of the test
```

Look at the shape, not the details. First come the steps a person would do: open the page, type, click. The last step is the check: it compares the actual result, what the page shows, with the expected result, the text "Welcome, Sam". If that text doesn't appear, the test fails.

```callout note
This example can't be run here: it needs a real browser and a real website. The programs you will run in this academy, starting in lesson 5, are much smaller and run right on the lesson page.
```

## Learn: How this academy works

### Lessons and steps

Each lesson is divided into steps. The list of steps sits under "In this lesson" (in a narrow window, open "Steps" to see it). Use "Next step" and "Previous step" to move between them, or pick any step from the list:

- Learn steps explain new ideas. Observe steps show examples to look at or try.
- Guided practice steps give you an exercise with help close by. Challenge steps give you one with less help.
- Review steps sum up the key ideas and common mistakes. Apply steps ask you to use what you learned on your own.

On the last step, click "Mark lesson complete" when you are done.

### Exercises and feedback

In a quiz, you choose or type answers and click "Check answers". In a code exercise, you write code in an editor: "Run" shows what your program prints, and "Submit" has it checked.

Each exercise lists "What will be checked" before you start. After checking, you see "Passed" or "Not yet", with an explanation for each requirement. You can try every exercise as many times as you like.

### Hints and solutions

In any exercise, quiz or code, click "Show hint" if you are stuck. Hints appear one at a time, gentlest first. Each hint you reveal is recorded in your progress, but a hint never lowers your score or locks anything.

Every exercise also has a reference solution: a worked answer with an explanation. It becomes available after you pass, after 3 attempts, or after you have revealed every hint. If you have not passed yet, the academy first asks whether you would like to try once more: working something out yourself is what makes it stick.

### Nothing is locked

You can open any lesson in any order. If a lesson builds on one you haven't finished, you see a "Recommended first" note, but you can still continue. The module ends with an assessment without hints. Its questions can change between attempts, and you can take it as often as you like.

### Your progress

The academy saves your progress automatically, on your own computer, in its `data` folder. There is no account, and nothing is sent over the internet.

### What automatic feedback can and cannot judge

The academy checks quiz answers, and it runs your code in a safe, closed-off area to compare what it prints with what was expected. It does not yet judge whether your code is neat.

It also cannot see your real computer. Steps that ask you to do something outside the academy, such as typing commands into your own terminal, are marked as self-assessed: you decide when you have done them.

## Guided practice: Check your understanding

You need 3 of the 4 answers right to pass. After you click "Check answers", each question shows an explanation, so a wrong answer teaches you something too. "Try again" starts a fresh attempt.

```exercise
quiz-welcome
```

## Review: Key ideas

- A program is a list of instructions that a computer follows, in order. Its text is called code. You will write it in JavaScript.
- A test compares the expected result with the actual result. When they differ, you have probably found a defect, or bug.
- Test automation means writing a program that carries out tests for you, quickly and the same way every time.
- Playwright controls a real browser: it visits pages, clicks, types and checks what the page shows. It cannot judge taste or fix bugs.
- Nothing is locked, hints never cost you anything, and your progress is saved on your own computer.

## Apply: Think like a tester

```callout note
Self-assessed. The academy cannot see this task. You decide when you have done it.
```

Choose a website you use often: an online shop, a library website or a weather site. Pick one thing people do there, such as searching for a product.

On paper, write down three checks for it: what you would do, and the expected result. For example:

| What I would do                        | Expected result                            |
| -------------------------------------- | ------------------------------------------ |
| Search for "umbrella"                  | A list of umbrellas appears                |
| Search for a word that matches nothing | A message says that nothing was found      |
| Click the first umbrella in the list   | Its page shows a name, a price and a photo |

If you like, try your three checks on the real website and write down each actual result. Did all three pass? Writing checks like these is the first half of every automated test.
