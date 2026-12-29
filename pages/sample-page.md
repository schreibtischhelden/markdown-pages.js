
# Heading Level 1 – Sample Page



<figure class="figure-right" style="width: 500px;">
    <a href="./assets/images/example.jpg" target="_blank">
        <img src="./assets/images/example.jpg" alt="an example image with caption" />
    </a>
    <figcaption>An example image with caption</figcaption>
</figure>

Egestas sed sed risus pretium quam vulputate dignissim. Eleifend donec pretium vulputate sapien nec sagittis aliquam malesuada bibendum. Ultricies tristique nulla aliquet enim tortor at auctor urna. Posuere urna nec tincidunt praesent semper. Eget sit amet tellus cras adipiscing enim eu turpis.

> _Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Auctor elit sed vulputate mi. Pellentesque elit ullamcorper dignissim cras._

Donec adipiscing tristique risus nec feugiat in fermentum. Risus at ultrices mi tempus imperdiet nulla malesuada pellentesque elit. Aliquet porttitor lacus luctus accumsan tortor posuere. Id diam maecenas ultricies mi eget mauris. Congue quisque egestas diam in arcu cursus euismod quis. Metus dictum at tempor commodo. At risus viverra adipiscing at in tellus integer feugiat. Rhoncus mattis rhoncus urna neque. 

## Heading Level 2

| Table Header 1 | Table Header 2 | Table Header 3 |
| :---           |      :----:    |           ---: |
| Table Data 1   | Table Data 3   |            100 |
| Table Data 2   | Table Data 4   |            200 |

A table that is wider than the text column scrolls sideways. The button at its top right (shown on hover) opens it enlarged, centred over the window – images work the same way:

| Version | Released | Browser support | Showdown | DOMPurify | Pico CSS | Highlight.js | Editor | Forms | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 2.4.0 | 2026-12 | evergreen browsers | 2.1.0 | 3.5.1 | 2.1.1 | 11.12.0 | 1.0.0 | 1.0.0 | keep regions out of placeholder expansion |
| 2.5.0 | 2026-12 | evergreen browsers | 2.1.0 | 3.5.1 | 2.1.1 | 11.12.0 | 1.0.0 | 1.0.0 | tags, pages left out of the search, Markdown defaults as on GitHub |
| 2.5.1 | 2026-12 | evergreen browsers | 2.1.0 | 3.5.1 | 2.1.1 | 11.12.0 | 1.0.0 | 1.0.0 | pages left out of the tags |
| 2.5.2 | 2026-12 | evergreen browsers | 2.1.0 | 3.5.2 | 2.1.1 | 11.13.0 | 1.0.0 | 1.0.0 | DOMPurify and highlight.js updated |
| 2.6.0 | 2026-12 | evergreen browsers | 2.1.0 | 3.5.2 | 2.1.1 | 11.13.0 | 1.0.0 | 1.0.0 | faster loading with `defer`, accessibility |
| 2.7.0 | 2026-12 | evergreen browsers | 2.1.0 | 3.5.2 | 2.1.1 | 11.13.0 | 1.0.0 | 1.0.0 | `+` at the end of tags |
| 2.3.0 | 2026-12 | evergreen browsers | 2.1.0 | 3.5.1 | 2.1.1 | 11.12.0 | 1.0.0 | 1.0.0 | enlarge tables and images |
| 2.2.0 | 2026-12 | evergreen browsers | 2.1.0 | 3.5.0 | 2.1.1 | 11.12.0 | 1.0.0 | 1.0.0 | translated pages, language switch |
| 2.1.1 | 2026-12 | evergreen browsers | 2.1.0 | 3.5.0 | 2.1.1 | 11.12.0 | 1.0.0 | 1.0.0 | dependency updates |
| 2.1.0 | 2026-11 | evergreen browsers | 2.1.0 | 3.4.0 | 2.1.1 | 11.11.1 | – | 1.0.0 | sections of the current page in the menu |

### Heading Level 3

<img class="img-left" src="./assets/images/example.jpg" style="width: 500px;" alt="an example image" />

Purus ut faucibus pulvinar elementum. Amet est placerat in egestas erat imperdiet sed euismod nisi. Fames ac turpis egestas maecenas pharetra convallis posuere morbi leo. Mauris vitae ultricies leo integer malesuada nunc vel risus commodo.

Aliquet bibendum enim facilisis gravida neque convallis a cras. Cras semper auctor neque vitae tempus quam pellentesque nec. Et netus et malesuada fames ac turpis egestas sed. Cras semper auctor neque vitae tempus quam pellentesque nec. Amet commodo nulla facilisi nullam vehicula. Auctor elit sed vulputate mi. Pellentesque elit ullamcorper dignissim cras. Venenatis lectus magna fringilla urna porttitor. Elit ullamcorper dignissim cras tincidunt lobortis feugiat vivamus at. Duis ut diam quam nulla. Vestibulum morbi blandit cursus risus at ultrices mi. Non tellus orci ac auctor augue mauris augue neque. Enim facilisis gravida neque convallis a cras semper auctor neque.

#### Heading Level 4

- Feugiat sed lectus vestibulum mattis ullamcorper velit sed. Mauris in aliquam sem fringilla ut.
- Odio aenean sed adipiscing diam donec adipiscing.
- Sed felis eget velit aliquet sagittis id.
- Nec dui nunc mattis enim.



## Extended syntax {#extended-syntax}

Elements of the [extended syntax](https://markdownguide.offshoot.io/extended-syntax/) – see [Writing pages](?page=writing-pages#markdown-syntax).

- [x] Task lists like on GitHub
- [ ] ~~Strikethrough~~, ==highlighted== text, H~2~O and E = mc^2^
- [ ] Emoji :tada:
- [ ] Automatic links: https://example.org

Markdown pages are rendered in the browser[^browser], so a simple web server is enough[^server].

Showdown
: Converts Markdown to HTML.

DOMPurify
: Removes scripts and event handlers.
: Runs after every conversion.

[^browser]: The Markdown files are loaded with `fetch()` and converted by Showdown.
[^server]: GitHub Pages, for example – see [Deployment](?page=deployment).

    Notes can have several paragraphs when they are indented.
