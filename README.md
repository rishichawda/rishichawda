<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/banner.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/banner.light.svg"><img src="assets/banner.light.svg" width="760" alt="Engineer. Photographer. Seeker of Adventures. I build tools, photograph the light and write down everything else."></picture></p>

<table>
<tr>
<td><picture><source media="(prefers-color-scheme: dark)" srcset="assets/ascii.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/ascii.light.svg"><img src="assets/ascii.light.svg" alt="RISHI"></picture></td>
<td align="right"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/aperture.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/aperture.light.svg"><img src="assets/aperture.light.svg" alt="Camera aperture"></picture></td>
</tr>
</table>

Principal software engineer on the Chef team at Progress, building DevSecOps and infrastructure tooling.

<!-- auto:links:start -->
<p>
<a href="https://rishikc.com/"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/link-website.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/link-website.light.svg"><img src="assets/link-website.light.svg" width="81" alt="Website"></picture></a>
<a href="https://www.linkedin.com/in/rkrishi/"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/link-linkedin.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/link-linkedin.light.svg"><img src="assets/link-linkedin.light.svg" width="84" alt="LinkedIn"></picture></a>
<a href="https://instagram.com/rishiikc"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/link-instagram.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/link-instagram.light.svg"><img src="assets/link-instagram.light.svg" width="93" alt="Instagram"></picture></a>
<a href="https://rishikc.com/gallery/"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/link-photography.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/link-photography.light.svg"><img src="assets/link-photography.light.svg" width="111" alt="Photography"></picture></a>
</p>
<!-- auto:links:end -->

<!-- auto:tiles:start -->
<!-- v:92baebbb862e -->
<p><picture><source media="(prefers-color-scheme: dark)" srcset="assets/tiles.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/tiles.light.svg"><img src="assets/tiles.light.svg" width="760" alt="At a glance: 40 essays on rishikc.com, 21 books on the shelf, 10 photo galleries, 7,225 contributions on GitHub"></picture></p>
<!-- auto:tiles:end -->

<!-- auto:language:start -->
<!-- v:5dfccff6f15c -->
<h3>About me, as code <picture><source media="(prefers-color-scheme: dark)" srcset="assets/language.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/language.light.svg"><img src="assets/language.light.svg" width="168" height="22" align="middle" alt="Language of the day: C++"></picture></h3>

```cpp
#include <optional>
#include <string>

struct Person {
    virtual std::string doing(int hour) const = 0;
    virtual std::optional<std::string> favorite_language() const = 0;
    virtual std::string opinion_of(const std::string &language) const = 0;
    virtual ~Person() = default;
};

struct Rishi : Person {
    std::string doing(int hour) const override {
        if (hour < 18) return "Chef Infra and Chef Courier";
        return "photography, cooking, reading, hiking";
    }
    std::optional<std::string> favorite_language() const override { return std::nullopt; }
    std::string opinion_of(const std::string &) const override { return "strong"; }
};

std::unique_ptr<Person> new_person(std::optional<std::string> favorite_language = std::nullopt) {
    if (favorite_language) throw std::invalid_argument("favorite language rejected: strong opinions about all of them");
    return std::make_unique<Rishi>();
}
```
<!-- auto:language:end -->

<!-- auto:heading-writing:start -->
<h3>Latest writing <picture><source media="(prefers-color-scheme: dark)" srcset="assets/label-auto.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/label-auto.light.svg"><img src="assets/label-auto.light.svg" width="79" height="20" align="middle" alt="auto, daily"></picture></h3>
<!-- auto:heading-writing:end -->

<!-- auto:writing:start -->
<!-- v:c18d50ec9f7a -->
<p><a href="https://rishikc.com/articles/mirage-vision-model-in-the-browser/"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/card.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/card.light.svg"><img src="assets/card.light.svg" width="760" alt="Newest article: Mirage Vision Model in the Browser: Is 22 MB Enough?: I ran Cactus Compute&#39;s 22 MB Mirage vision model in the browser beside Tesseract.js and Florence-2, on invented text and my own photos. Try it on your image."></picture></a></p>
<table>
<tr><td><a href="https://rishikc.com/bits/cactus-mirage-vision-model-22-mb/">Mirage OCR Publishes Its 306 Characters. I Want to Test ß</a></td><td align="right" nowrap><sub>note, 15 Nov</sub></td></tr>
<tr><td><a href="https://rishikc.com/articles/threejs-offscreencanvas-web-worker-pagespeed/">Three.js in a Web Worker: Fixing a 64 PageSpeed Score</a></td><td align="right" nowrap><sub>article, 31 Oct</sub></td></tr>
<tr><td><a href="https://rishikc.com/bits/npm-warn-old-lockfile/">Why npm warn old lockfile Keeps Showing Up in Your CI Log</a></td><td align="right" nowrap><sub>note, 28 Oct</sub></td></tr>
</table>
<!-- auto:writing:end -->

<!-- auto:heading-shipped:start -->
<h3>Recently shipped <picture><source media="(prefers-color-scheme: dark)" srcset="assets/label-auto.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/label-auto.light.svg"><img src="assets/label-auto.light.svg" width="79" height="20" align="middle" alt="auto, daily"></picture></h3>
<!-- auto:heading-shipped:end -->

<!-- auto:shipped:start -->
<table>
<tr><td><b><a href="https://github.com/rishichawda/rishikc.com">rishikc.com</a></b> Personal website and blog.</td><td align="right" nowrap><sub>pushed 18 Dec</sub></td></tr>
<tr><td><b><a href="https://github.com/rishichawda/remark-notes-plugin">remark-notes-plugin</a></b> A remark plugin that turns markdown blockquotes into styled note callouts, with a custom title, six types, light and dark themes and ten looks.</td><td align="right" nowrap><sub>pushed 18 Dec</sub></td></tr>
<tr><td><b><a href="https://github.com/rishichawda/sensei">sensei</a></b> Learn anything in Claude Code with a plan you approve first and a check you pass at every step. Looks facts up on the web before it teaches.</td><td align="right" nowrap><sub>pushed 10 Dec</sub></td></tr>
</table>
<!-- auto:shipped:end -->

<!-- auto:heading-snake:start -->
<h3>GitHub activity <picture><source media="(prefers-color-scheme: dark)" srcset="assets/label-auto.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/label-auto.light.svg"><img src="assets/label-auto.light.svg" width="79" height="20" align="middle" alt="auto, daily"></picture></h3>
<!-- auto:heading-snake:end -->

<!-- auto:snake:start -->
<!-- v:410794d8e0d0 -->
<p><picture><source media="(prefers-color-scheme: dark)" srcset="assets/snake.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/snake.light.svg"><img src="assets/snake.light.svg" width="758" alt="Contribution squares for the last 40 weeks, with a snake"></picture></p>
<!-- auto:snake:end -->

<!-- auto:connect4:start -->
<!-- v:2957fabf5bf7 -->
<table>
<tr>
<td nowrap><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C1"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/connect4-col-1.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/connect4-col-1.light.svg"><img src="assets/connect4-col-1.light.svg" width="34" alt="Column 1"></picture></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C2"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/connect4-col-2.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/connect4-col-2.light.svg"><img src="assets/connect4-col-2.light.svg" width="34" alt="Column 2"></picture></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C3"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/connect4-col-3.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/connect4-col-3.light.svg"><img src="assets/connect4-col-3.light.svg" width="34" alt="Column 3"></picture></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C4"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/connect4-col-4.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/connect4-col-4.light.svg"><img src="assets/connect4-col-4.light.svg" width="34" alt="Column 4"></picture></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C5"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/connect4-col-5.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/connect4-col-5.light.svg"><img src="assets/connect4-col-5.light.svg" width="34" alt="Column 5"></picture></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C6"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/connect4-col-6.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/connect4-col-6.light.svg"><img src="assets/connect4-col-6.light.svg" width="34" alt="Column 6"></picture></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C7"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/connect4-col-7.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/connect4-col-7.light.svg"><img src="assets/connect4-col-7.light.svg" width="34" alt="Column 7"></picture></a><br><picture><source media="(prefers-color-scheme: dark)" srcset="assets/connect4.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/connect4.light.svg"><img src="assets/connect4.light.svg" width="238" alt="Connect Four board: 0 red discs, 0 yellow discs, red to drop next"></picture></td>
<td><b>Play Connect Four with me</b><br>Click a column number to drop your disc. Anyone can join.</td>
</tr>
</table>
<!-- auto:connect4:end -->

<!-- auto:poke:start -->
<!-- v:85ccb3bddcbe -->
<table>
<tr>
<td>This README has been poked <b>0</b> times.</td>
<td align="right"><a href="https://github.com/rishichawda/rishichawda/issues/new?title=poke"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/poke.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/poke.light.svg"><img src="assets/poke.light.svg" width="73" alt="Poke it"></picture></a></td>
</tr>
</table>
<!-- auto:poke:end -->

<!-- auto:heading-quote:start -->
<h3>From my reads <picture><source media="(prefers-color-scheme: dark)" srcset="assets/label-quote.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/label-quote.light.svg"><img src="assets/label-quote.light.svg" width="111" height="20" align="middle" alt="new quote daily"></picture></h3>
<!-- auto:heading-quote:end -->

<!-- auto:quote:start -->
<p><em>Experience is the name everyone gives to their mistakes.</em><br>
<sub>Oscar Wilde</sub></p>
<!-- auto:quote:end -->

<table>
<tr>
<td><b>Ask me anything</b><br>Ask me about photography, web performance and frontend, accessibility and testing, cooking and books, or something I wrote. I read everything and reply when I can.<br>
<!-- auto:ask-chips:start -->
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/chip-work.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/chip-work.light.svg"><img src="assets/chip-work.light.svg" width="99" alt="Work with me"></picture>
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/chip-wrote.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/chip-wrote.light.svg"><img src="assets/chip-wrote.light.svg" width="161" alt="About something I wrote"></picture>
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/chip-hello.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/chip-hello.light.svg"><img src="assets/chip-hello.light.svg" width="120" alt="Just saying hello"></picture>
<!-- auto:ask-chips:end -->
</td>
<td align="right" width="200" nowrap>
<!-- auto:contact:start -->
<a href="https://rishikc.com/contact/"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/button-contact.dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/button-contact.light.svg"><img src="assets/button-contact.light.svg" width="176" alt="Open my contact page"></picture></a>
<!-- auto:contact:end -->
</td>
</tr>
</table>

---

<!-- auto:refreshed:start -->
<p><sub>Everything marked auto is rewritten by a scheduled workflow. Last refreshed: 18 Dec 2026, 09:41 UTC.</sub></p>
<!-- auto:refreshed:end -->
<!-- auto:static:start -->
<!-- v:b19789e89b41 -->
<!-- auto:static:end -->
