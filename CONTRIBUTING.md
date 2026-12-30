# Contributing to Kick UI

Thanks for being here! Kick UI is free and open source, and every bug report,
typo fix and new idea helps. You do not need to be a Web3 expert: the demos use
fake data, so you never need a wallet or real money to work on them.

## Ways to help

| I want to...                             | Do this                                                                                                                           |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Report a bug                             | [Open a bug report](https://github.com/Shivam-Prajapati-59/Kick-UI/issues/new?template=bug_report.yml)                            |
| Suggest a component                      | [Share your idea](https://github.com/Shivam-Prajapati-59/Kick-UI/issues/new?template=component_idea.yml)                          |
| Fix a bug, a typo or docs                | Open a pull request. Small fixes need no permission                                                                               |
| Add a prop or change how something works | [Open an issue](https://github.com/Shivam-Prajapati-59/Kick-UI/issues/new/choose) first, so we can agree on it                    |
| Build a new component                    | Share the idea first and wait for a yes, so your work is not wasted                                                               |
| Find something to do                     | Look for [good first issues](https://github.com/Shivam-Prajapati-59/Kick-UI/labels/good%20first%20issue) and comment to claim one |

## Set up the project

You need [Node.js](https://nodejs.org) 20 or newer and [Bun](https://bun.sh) 1.3 or newer.

1. [Fork the repo](https://github.com/Shivam-Prajapati-59/Kick-UI/fork) on GitHub.
2. Clone your fork, make a branch and start the site:

```bash
git clone https://github.com/<your-username>/Kick-UI.git
cd Kick-UI
git checkout -b my-change
bun install
bun dev
```

3. Open [localhost:3000](http://localhost:3000). There are no keys or `.env` files to set up.

## Where things are

One component is four files that share one name. For `wallet-card`:

| File                                                       | What it is                          |
| ---------------------------------------------------------- | ----------------------------------- |
| `registry/new-york/components/wallet-card/wallet-card.tsx` | The component people install        |
| `src/demos/wallet-card.tsx`                                | The live demo, with fake data       |
| `content/components/cards/wallet-card.mdx`                 | The docs page                       |
| `registry.json`                                            | The entry that makes it installable |

Files in `public/r/` and `src/generated/` are made by scripts, so never edit them by hand.

## Change an existing component

1. Edit the component, then check it at `localhost:3000/components/<name>`.
2. Try it in light and dark mode, and at phone and desktop width.
3. If you changed a prop, update the props table in its `.mdx` file.
4. Rebuild the generated files and run the checks:

```bash
bun registry:build
bun docs:build
bun run test
```

Commit the rebuilt files with your change.

## Add a new component

1. [Share the idea](https://github.com/Shivam-Prajapati-59/Kick-UI/issues/new?template=component_idea.yml) and wait for a yes.
2. Create the four files above. Copying a similar component is the easiest start.
3. Work through the [new component checklist](./docs/adding-a-component.md).
4. Run the same commands as above.

## Open a pull request

- Send it to the `main` branch, and keep it to one change.
- Use a title that says what changed, like "Fix wallet card overflow on small phones".
- Add a screenshot or a short video if anything looks different.
- There is no automatic CI yet, so please run `bun run test` yourself first.

Not finished, or not sure? Open a draft pull request and ask. If a review goes
quiet, leave a comment.

## Using AI tools

AI coding tools are welcome. Point them at [CONTEXT.md](./CONTEXT.md) first.
Please read and try the result yourself before you send it: you are responsible
for the code in your pull request.

## Need help?

Comment on the issue you are working on, or message
[@Shivamp69_ on X](https://x.com/Shivamp69_).

## License

Your contributions are released under the project's [MIT License](./LICENSE).
