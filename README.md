# grail portfolio

Live at https://usergrail.github.io/. GitHub Pages publishes the generated HTML from the root of main.

## Preview locally

Run node portfolio/build.cjs with Node.js 18.17 or newer. Open portfolio/site/index.html. Local preview links work directly from disk.

## Add a journal report

1. Copy portfolio/REPORT-TEMPLATE.md into portfolio/source/reports/ and give it a lowercase, hyphenated filename.
2. Write your title, summary, and report. Dates, repository links, and images are optional. Put the report image in portfolio/source/assets/ and include imageAlt. Use pinned: true to put a report at the top.
3. Run node portfolio/build.cjs --pages to regenerate the published HTML and assets. The journal index and previous/next links update with the reports.
4. Commit the source and generated files, then push to main. If you remove or rename a report, also remove its old generated journal page in that commit.

Edit the templates under portfolio/source/pages/ and the styling under portfolio/source/assets/. Generated files at the repository root are replaced by the next build.
