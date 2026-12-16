# AXER WINDOWS STUDIO

**Master Your Windows Environment.** AXER WINDOWS STUDIO is a premium, independent learning platform for planning a Windows 11 setup, personalizing a desktop, installing software safely, and diagnosing common problems.

The site is built with semantic HTML, CSS, vanilla JavaScript, and JSON. It has no application server, database, build step, or paid API. Guide completion, bookmarks, recently viewed pages, and checklist state are kept in the current browser's `localStorage`; they do not sync between devices.

## Features

- Seven structured learning modules with practical, step-by-step Windows 11 guides.
- Guide reading progress, table of contents, completion, bookmarks, related reading, and official references.
- Five interactive setup checklists with saved progress.
- A searchable PowerShell library with parameter explanations, sample output, risk level, and recovery notes.
- Client-side search across guide titles, topics, categories, and commands.
- A local progress dashboard, responsive navigation, keyboard-friendly search, and reduced-motion support.
- GitHub Actions deployment to GitHub Pages, including repository-subdirectory-safe asset and JSON paths.

## Technology

- HTML5, CSS3, and browser-native JavaScript.
- JSON files for guide, checklist, and command content.
- `localStorage` for browser-local learning preferences.
- GitHub Pages and GitHub Actions for static hosting.

## Repository structure

```text
.
├── .github/workflows/deploy.yml   # GitHub Pages deployment
├── app.js                         # Client-side routing, search, and interactions
├── assets/favicon.svg              # Site icon
├── data/
│   ├── checklists.json             # Setup checklist content
│   ├── commands.json               # Reviewed PowerShell reference
│   └── guides.json                 # Academy guide content
├── index.html                      # Static application shell
└── styles.css                      # Responsive visual system
```

## Local preview

JSON content is fetched by the browser, so serve the directory over HTTP rather than opening `index.html` directly:

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000>. Any static file server works; no dependencies need to be installed.

## GitHub Pages deployment

1. Push the project to the repository's `main` branch.
2. In **Settings → Pages**, choose **GitHub Actions** as the build and deployment source if it is not already selected.
3. The workflow in `.github/workflows/deploy.yml` stages only the site files into `_site`, uploads that directory as the Pages artifact, and deploys it. Subsequent pushes to `main` deploy automatically; manual runs are available under **Actions**.
4. Wait for the **Deploy to GitHub Pages** workflow to complete, then open the deployment URL shown in the workflow summary or repository Pages settings.

The application fetches data and assets relative to the deployed site, so it works from a project-site subdirectory. For this repository, the expected URL is:

<https://amosaxer.github.io/AXER-Windows-Studio/>

## Contributing

Keep tutorial steps accurate for Windows 11, note edition or release differences, and prefer Microsoft documentation as the technical reference. For command-library changes, verify the command and its parameters against Microsoft Learn; document output, privileges, risk, and recovery behavior. Content is JSON, so validate JSON syntax and test the rendered guide, search, and relevant interactions before opening a pull request.

## License

No license has been selected yet. Unless a license is added to the repository, all rights are reserved by the copyright holder and reuse is not granted by default. Add a `LICENSE` file before redistributing or accepting substantial external contributions.
