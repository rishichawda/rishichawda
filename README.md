<!-- auto:banner:start -->
<p align="center"><img src="assets/banner.dark.svg#gh-dark-mode-only" width="838" height="96" alt="Engineer. Photographer. Seeker of Adventures. I build tools, photograph the light and write down everything else."><img src="assets/banner.light.svg#gh-light-mode-only" width="838" height="96" alt="Engineer. Photographer. Seeker of Adventures. I build tools, photograph the light and write down everything else."></p>
<!-- auto:banner:end -->

<!-- auto:masthead:start -->
<p><img src="assets/masthead.dark.svg#gh-dark-mode-only" width="838" height="96" alt="RISHI in ASCII art, and a camera aperture"><img src="assets/masthead.light.svg#gh-light-mode-only" width="838" height="96" alt="RISHI in ASCII art, and a camera aperture"></p>
<!-- auto:masthead:end -->

Principal software engineer on the Chef team at Progress, building DevSecOps and infrastructure tooling.

<!-- auto:links:start -->
<p><a href="https://rishikc.com/#gh-dark-mode-only"><img src="assets/link-website.dark.svg#gh-dark-mode-only" width="89" height="28" alt="Website"></a><a href="https://rishikc.com/#gh-light-mode-only"><img src="assets/link-website.light.svg#gh-light-mode-only" width="89" height="28" alt="Website"></a><a href="https://www.linkedin.com/in/rkrishi/#gh-dark-mode-only"><img src="assets/link-linkedin.dark.svg#gh-dark-mode-only" width="92" height="28" alt="LinkedIn"></a><a href="https://www.linkedin.com/in/rkrishi/#gh-light-mode-only"><img src="assets/link-linkedin.light.svg#gh-light-mode-only" width="92" height="28" alt="LinkedIn"></a><a href="https://instagram.com/rishiikc#gh-dark-mode-only"><img src="assets/link-instagram.dark.svg#gh-dark-mode-only" width="101" height="28" alt="Instagram"></a><a href="https://instagram.com/rishiikc#gh-light-mode-only"><img src="assets/link-instagram.light.svg#gh-light-mode-only" width="101" height="28" alt="Instagram"></a><a href="https://rishikc.com/gallery/#gh-dark-mode-only"><img src="assets/link-photography.dark.svg#gh-dark-mode-only" width="119" height="28" alt="Photography"></a><a href="https://rishikc.com/gallery/#gh-light-mode-only"><img src="assets/link-photography.light.svg#gh-light-mode-only" width="119" height="28" alt="Photography"></a></p>
<!-- auto:links:end -->

<!-- auto:tiles:start -->
<!-- v:f718ae8e0779 -->
<p><img src="assets/tiles.dark.svg#gh-dark-mode-only" width="838" height="77" alt="At a glance: 40 essays on rishikc.com, 21 books on the shelf, 10 photo galleries, 10,565 contributions on GitHub"><img src="assets/tiles.light.svg#gh-light-mode-only" width="838" height="77" alt="At a glance: 40 essays on rishikc.com, 21 books on the shelf, 10 photo galleries, 10,565 contributions on GitHub"></p>
<!-- auto:tiles:end -->

<!-- auto:language:start -->
<!-- v:a03b7f85bfc9 -->
<p><img src="assets/language.dark.svg#gh-dark-mode-only" width="151" height="22" align="top" alt="Today&#39;s language: C++"><img src="assets/language.light.svg#gh-light-mode-only" width="151" height="22" align="top" alt="Today&#39;s language: C++"></p>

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
<h3>Latest writing <img src="assets/label-auto.dark.svg#gh-dark-mode-only" width="97" height="20" align="absmiddle" alt="updates daily"><img src="assets/label-auto.light.svg#gh-light-mode-only" width="97" height="20" align="absmiddle" alt="updates daily"></h3>
<!-- auto:heading-writing:end -->

<!-- auto:writing:start -->
<!-- v:367a015ca9f3 -->
<p><a href="https://rishikc.com/articles/mirage-vision-model-in-the-browser/#gh-dark-mode-only"><img src="assets/card.dark.svg#gh-dark-mode-only" width="838" height="154" alt="Newest article: Mirage Vision Model in the Browser: Is 22 MB Enough?: I ran Cactus Compute&#39;s 22 MB Mirage vision model in the browser beside Tesseract.js and Florence-2, on invented text and my own photos. Try it on your image."></a><a href="https://rishikc.com/articles/mirage-vision-model-in-the-browser/#gh-light-mode-only"><img src="assets/card.light.svg#gh-light-mode-only" width="838" height="154" alt="Newest article: Mirage Vision Model in the Browser: Is 22 MB Enough?: I ran Cactus Compute&#39;s 22 MB Mirage vision model in the browser beside Tesseract.js and Florence-2, on invented text and my own photos. Try it on your image."></a></p>
<p><a href="https://rishikc.com/bits/cactus-mirage-vision-model-22-mb/#gh-dark-mode-only"><img src="assets/writing-1.dark.svg#gh-dark-mode-only" width="838" height="38" align="top" alt="Mirage OCR Publishes Its 306 Characters. I Want to Test ß, note, 15 Nov"></a><a href="https://rishikc.com/bits/cactus-mirage-vision-model-22-mb/#gh-light-mode-only"><img src="assets/writing-1.light.svg#gh-light-mode-only" width="838" height="38" align="top" alt="Mirage OCR Publishes Its 306 Characters. I Want to Test ß, note, 15 Nov"></a><br>
<a href="https://rishikc.com/articles/threejs-offscreencanvas-web-worker-pagespeed/#gh-dark-mode-only"><img src="assets/writing-2.dark.svg#gh-dark-mode-only" width="838" height="38" align="top" alt="Three.js in a Web Worker: Fixing a 64 PageSpeed Score, article, 31 Oct"></a><a href="https://rishikc.com/articles/threejs-offscreencanvas-web-worker-pagespeed/#gh-light-mode-only"><img src="assets/writing-2.light.svg#gh-light-mode-only" width="838" height="38" align="top" alt="Three.js in a Web Worker: Fixing a 64 PageSpeed Score, article, 31 Oct"></a><br>
<a href="https://rishikc.com/bits/npm-warn-old-lockfile/#gh-dark-mode-only"><img src="assets/writing-3.dark.svg#gh-dark-mode-only" width="838" height="38" align="top" alt="Why npm warn old lockfile Keeps Showing Up in Your CI Log, note, 28 Oct"></a><a href="https://rishikc.com/bits/npm-warn-old-lockfile/#gh-light-mode-only"><img src="assets/writing-3.light.svg#gh-light-mode-only" width="838" height="38" align="top" alt="Why npm warn old lockfile Keeps Showing Up in Your CI Log, note, 28 Oct"></a></p>
<!-- auto:writing:end -->

<!-- auto:heading-shipped:start -->
<h3>Recently shipped <img src="assets/label-auto.dark.svg#gh-dark-mode-only" width="97" height="20" align="absmiddle" alt="updates daily"><img src="assets/label-auto.light.svg#gh-light-mode-only" width="97" height="20" align="absmiddle" alt="updates daily"></h3>
<!-- auto:heading-shipped:end -->

<!-- auto:shipped:start -->
<!-- v:d7b975c1256d -->
<p><a href="https://github.com/rishichawda/rishikc.com#gh-dark-mode-only"><img src="assets/shipped-1.dark.svg#gh-dark-mode-only" width="838" height="44" align="top" alt="rishikc.com Personal website and blog., pushed 18 Dec"></a><a href="https://github.com/rishichawda/rishikc.com#gh-light-mode-only"><img src="assets/shipped-1.light.svg#gh-light-mode-only" width="838" height="44" align="top" alt="rishikc.com Personal website and blog., pushed 18 Dec"></a><br>
<a href="https://github.com/rishichawda/remark-notes-plugin#gh-dark-mode-only"><img src="assets/shipped-2.dark.svg#gh-dark-mode-only" width="838" height="44" align="top" alt="remark-notes-plugin A remark plugin that turns markdown blockquotes into styled note callouts, with a custom title, six types, light and dark themes and ten looks., pushed 18 Dec"></a><a href="https://github.com/rishichawda/remark-notes-plugin#gh-light-mode-only"><img src="assets/shipped-2.light.svg#gh-light-mode-only" width="838" height="44" align="top" alt="remark-notes-plugin A remark plugin that turns markdown blockquotes into styled note callouts, with a custom title, six types, light and dark themes and ten looks., pushed 18 Dec"></a><br>
<a href="https://github.com/rishichawda/sensei#gh-dark-mode-only"><img src="assets/shipped-3.dark.svg#gh-dark-mode-only" width="838" height="44" align="top" alt="sensei Learn anything in Claude Code with a plan you approve first and a check you pass at every step. Looks facts up on the web before it teaches., pushed 10 Dec"></a><a href="https://github.com/rishichawda/sensei#gh-light-mode-only"><img src="assets/shipped-3.light.svg#gh-light-mode-only" width="838" height="44" align="top" alt="sensei Learn anything in Claude Code with a plan you approve first and a check you pass at every step. Looks facts up on the web before it teaches., pushed 10 Dec"></a></p>
<!-- auto:shipped:end -->

<!-- auto:heading-snake:start -->
<h3>GitHub activity <img src="assets/label-auto.dark.svg#gh-dark-mode-only" width="97" height="20" align="absmiddle" alt="updates daily"><img src="assets/label-auto.light.svg#gh-light-mode-only" width="97" height="20" align="absmiddle" alt="updates daily"></h3>
<!-- auto:heading-snake:end -->

<!-- auto:snake:start -->
<!-- v:f426e7cbb04d -->
<p><img src="assets/snake.dark.svg#gh-dark-mode-only" width="838" height="133" alt="Contribution squares for the last year, with a snake"><img src="assets/snake.light.svg#gh-light-mode-only" width="838" height="133" alt="Contribution squares for the last year, with a snake"></p>
<!-- auto:snake:end -->

<!-- auto:connect4:start -->
<!-- v:0ebc73f4e479 -->
<p><img src="assets/connect4-edge.dark.svg#gh-dark-mode-only" width="20" height="244" align="top" alt="Connect Four card"><img src="assets/connect4-edge.light.svg#gh-light-mode-only" width="20" height="244" align="top" alt="Connect Four card"><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C1#gh-dark-mode-only"><img src="assets/connect4-col-1.dark.svg#gh-dark-mode-only" width="30" height="244" align="top" alt="Drop a disc in column 1: 0 red discs, 0 yellow discs, red to drop next"></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C1#gh-light-mode-only"><img src="assets/connect4-col-1.light.svg#gh-light-mode-only" width="30" height="244" align="top" alt="Drop a disc in column 1: 0 red discs, 0 yellow discs, red to drop next"></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C2#gh-dark-mode-only"><img src="assets/connect4-col-2.dark.svg#gh-dark-mode-only" width="30" height="244" align="top" alt="Drop a disc in column 2: 0 red discs, 0 yellow discs, red to drop next"></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C2#gh-light-mode-only"><img src="assets/connect4-col-2.light.svg#gh-light-mode-only" width="30" height="244" align="top" alt="Drop a disc in column 2: 0 red discs, 0 yellow discs, red to drop next"></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C3#gh-dark-mode-only"><img src="assets/connect4-col-3.dark.svg#gh-dark-mode-only" width="30" height="244" align="top" alt="Drop a disc in column 3: 0 red discs, 0 yellow discs, red to drop next"></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C3#gh-light-mode-only"><img src="assets/connect4-col-3.light.svg#gh-light-mode-only" width="30" height="244" align="top" alt="Drop a disc in column 3: 0 red discs, 0 yellow discs, red to drop next"></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C4#gh-dark-mode-only"><img src="assets/connect4-col-4.dark.svg#gh-dark-mode-only" width="30" height="244" align="top" alt="Drop a disc in column 4: 0 red discs, 0 yellow discs, red to drop next"></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C4#gh-light-mode-only"><img src="assets/connect4-col-4.light.svg#gh-light-mode-only" width="30" height="244" align="top" alt="Drop a disc in column 4: 0 red discs, 0 yellow discs, red to drop next"></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C5#gh-dark-mode-only"><img src="assets/connect4-col-5.dark.svg#gh-dark-mode-only" width="30" height="244" align="top" alt="Drop a disc in column 5: 0 red discs, 0 yellow discs, red to drop next"></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C5#gh-light-mode-only"><img src="assets/connect4-col-5.light.svg#gh-light-mode-only" width="30" height="244" align="top" alt="Drop a disc in column 5: 0 red discs, 0 yellow discs, red to drop next"></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C6#gh-dark-mode-only"><img src="assets/connect4-col-6.dark.svg#gh-dark-mode-only" width="30" height="244" align="top" alt="Drop a disc in column 6: 0 red discs, 0 yellow discs, red to drop next"></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C6#gh-light-mode-only"><img src="assets/connect4-col-6.light.svg#gh-light-mode-only" width="30" height="244" align="top" alt="Drop a disc in column 6: 0 red discs, 0 yellow discs, red to drop next"></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C7#gh-dark-mode-only"><img src="assets/connect4-col-7.dark.svg#gh-dark-mode-only" width="30" height="244" align="top" alt="Drop a disc in column 7: 0 red discs, 0 yellow discs, red to drop next"></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=connect4%7Cdrop%7Cred%7C7#gh-light-mode-only"><img src="assets/connect4-col-7.light.svg#gh-light-mode-only" width="30" height="244" align="top" alt="Drop a disc in column 7: 0 red discs, 0 yellow discs, red to drop next"></a><a href="assets/connect4-join.dark.svg#gh-dark-mode-only"><picture><source media="(max-width: 1299px)" srcset="assets/connect4-join-narrow.dark.svg"><img src="assets/connect4-join.dark.svg#gh-dark-mode-only" width="20" align="top" alt="Connect Four card"></picture></a><a href="assets/connect4-join.light.svg#gh-light-mode-only"><picture><source media="(max-width: 1299px)" srcset="assets/connect4-join-narrow.light.svg"><img src="assets/connect4-join.light.svg#gh-light-mode-only" width="20" align="top" alt="Connect Four card"></picture></a><a href="assets/connect4-text.dark.svg#gh-dark-mode-only"><picture><source media="(max-width: 480px)" srcset="assets/connect4-text-phone.dark.svg"><source media="(max-width: 1299px)" srcset="assets/connect4-text-narrow.dark.svg"><img src="assets/connect4-text.dark.svg#gh-dark-mode-only" width="588" align="top" alt="Play Connect Four with me: Click a column number to drop your disc. Anyone can join."></picture></a><a href="assets/connect4-text.light.svg#gh-light-mode-only"><picture><source media="(max-width: 480px)" srcset="assets/connect4-text-phone.light.svg"><source media="(max-width: 1299px)" srcset="assets/connect4-text-narrow.light.svg"><img src="assets/connect4-text.light.svg#gh-light-mode-only" width="588" align="top" alt="Play Connect Four with me: Click a column number to drop your disc. Anyone can join."></picture></a></p>
<!-- auto:connect4:end -->

<!-- auto:poke:start -->
<!-- v:f15bfc69814f -->
<p><a href="https://github.com/rishichawda/rishichawda/issues/new?title=poke#gh-dark-mode-only"><img src="assets/poke.dark.svg#gh-dark-mode-only" width="838" height="69" alt="This README has been poked 0 times.: Poke it"></a><a href="https://github.com/rishichawda/rishichawda/issues/new?title=poke#gh-light-mode-only"><img src="assets/poke.light.svg#gh-light-mode-only" width="838" height="69" alt="This README has been poked 0 times.: Poke it"></a></p>
<!-- auto:poke:end -->

<!-- auto:heading-quote:start -->
<h3>From my reads <img src="assets/label-quote.dark.svg#gh-dark-mode-only" width="111" height="20" align="absmiddle" alt="new quote daily"><img src="assets/label-quote.light.svg#gh-light-mode-only" width="111" height="20" align="absmiddle" alt="new quote daily"></h3>
<!-- auto:heading-quote:end -->

<!-- auto:quote:start -->
<p><em>Experience is the name everyone gives to their mistakes.</em><br>
<sub>Oscar Wilde</sub></p>
<!-- auto:quote:end -->

<!-- auto:ask:start -->
<p><a href="https://rishikc.com/contact/#gh-dark-mode-only"><img src="assets/ask.dark.svg#gh-dark-mode-only" width="838" height="163" alt="Ask me anything: Ask me about photography, web performance and frontend, accessibility and testing, cooking and books, or something I wrote. I read everything and reply when I can. Work with me, About something I wrote, Just saying hello. Open my contact page"></a><a href="https://rishikc.com/contact/#gh-light-mode-only"><img src="assets/ask.light.svg#gh-light-mode-only" width="838" height="163" alt="Ask me anything: Ask me about photography, web performance and frontend, accessibility and testing, cooking and books, or something I wrote. I read everything and reply when I can. Work with me, About something I wrote, Just saying hello. Open my contact page"></a></p>
<!-- auto:ask:end -->

---

<!-- auto:refreshed:start -->
<p><sub>A scheduled workflow refreshes the sections with a daily label. Last refreshed: 18 Dec 2026, 13:17 UTC.</sub></p>
<!-- auto:refreshed:end -->
<!-- auto:static:start -->
<!-- v:155fb09fff59 -->
<!-- auto:static:end -->
