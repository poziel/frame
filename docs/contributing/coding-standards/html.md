# HTML and template markup

Use the [Google HTML/CSS Style Guide](https://google.github.io/styleguide/htmlcssguide.html)
as the baseline, with the project exceptions below and the Vue-specific rules
in [Vue components](vue.md).

Use semantic elements matching the interaction: buttons for actions, links for
navigation, labels for inputs, and appropriate landmarks. Prefer native
semantics over unnecessary ARIA. Interactive controls need an accessible name,
keyboard access, and visible focus. Keep heading levels meaningful.

Use lowercase native tag names and double-quoted attributes. Keep explicit
closing tags for non-void HTML elements, even when the HTML specification allows
omission. Use `<!doctype html>` in standalone HTML documents and declare UTF-8.
Only meaningful identifiers belong in IDs; use classes for styling.

Indent with two spaces. Keep short attribute lists on one line and wrap longer
ones. In a multiline Vue template, finish each tag on its own line, with its
delimiter after its final attribute. Start the next node on a new line where
the markup allows it. Keep inline text and elements together wherever a new
line would change rendered whitespace. The shared formatter uses strict HTML
whitespace sensitivity to preserve these cases. Keep substantial script or
style logic out of markup.

Do not rewrite URLs, accessibility labels, or rendered text as a formatting
change. Accessibility behavior and content correctness still need review;
well-formatted markup does not establish either one.
