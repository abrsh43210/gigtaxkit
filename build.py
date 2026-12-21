#!/usr/bin/env python3
"""Builds the static site from src/ into docs/ (GitHub Pages serves docs/).

Edit the CONFIG block, then run:  python3 build.py
"""
import json, os, re, shutil, datetime, html

# ---------------- CONFIG ----------------
SITE_NAME = "GigTaxKit"
SITE_URL = os.environ.get("SITE_URL", "https://abrsh43210.github.io/gigtaxkit")  # no trailing slash; change when you add a domain
CONTACT_EMAIL = os.environ.get("CONTACT_EMAIL", "gigtaxkit.help@gmail.com")           # put a real inbox you read here
ADSENSE_CLIENT = os.environ.get("ADSENSE_CLIENT", "")                            # e.g. "ca-pub-1234567890123456" after AdSense gives it to you
GA_ID = os.environ.get("GA_ID", "GTM-MNXD93D2")                                            # optional Google Analytics 4 id, e.g. "G-XXXXXXX"
AUTHOR = os.environ.get("AUTHOR", "Abraham Fikadu")                                                   # the person who writes and checks the pages; shown in each sources box
# ----------------------------------------

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = os.path.join(ROOT, "src"), os.path.join(ROOT, "docs")
TODAY = datetime.date.today().isoformat()

NAV = [("Tools", "/"), ("Self-employment tax", "/self-employment-tax-calculator/"),
       ("Quarterly taxes", "/quarterly-estimated-tax-calculator/"), ("Mileage", "/mileage-deduction-calculator/"),
       ("Guides", "/guides/")]

TOOLS = [
    ("/self-employment-tax-calculator/", "Self-Employment Tax Calculator", "Social Security, Medicare and federal income tax on 1099 income, with the QBI deduction."),
    ("/quarterly-estimated-tax-calculator/", "Quarterly Estimated Tax Calculator", "What to pay each quarter, using the IRS safe-harbor rules."),
    ("/driver-tax-calculator/", "Rideshare & Delivery Driver Tax Calculator", "Uber, Lyft and DoorDash: tax on your driving and what to save each week."),
    ("/mileage-deduction-calculator/", "Mileage Deduction Calculator", "Standard mileage vs. actual expenses, and how much tax it saves."),
    ("/freelance-hourly-rate-calculator/", "Freelance Hourly Rate Calculator", "The rate you need to hit a take-home goal after tax and unpaid time."),
    ("/1099-vs-w2-calculator/", "1099 vs. W-2 Job Calculator", "Compare a contract rate with a salary offer, side by side."),
    ("/tips-deduction-calculator/", "Tips Deduction Calculator", "How much of your tips you can deduct, up to $25,000, and the tax it saves."),
    ("/llc-vs-s-corp-calculator/", "LLC vs. S Corp Calculator", "Whether an S corp saves you tax after payroll and extra costs."),
    ("/home-office-deduction-calculator/", "Home Office Deduction Calculator", "Simplified vs. regular method, and the tax each one saves."),
    ("/estimated-tax-penalty-calculator/", "Estimated Tax Penalty Calculator", "What missed or late 2026 quarterly payments will cost you."),    ("/overtime-deduction-calculator/", "Overtime Deduction Calculator", "How much of your overtime pay you can deduct, up to $12,500, and the tax it saves."),
    ("/senior-deduction-calculator/", "Senior Deduction Calculator (65+)", "The new extra $6,000 deduction for people 65 and older, after the income limit."),
    ("/car-loan-interest-deduction/", "Car Loan Interest Deduction Checker", "Whether your new-car loan qualifies, and how drivers should split the interest."),
    ("/etsy-ebay-seller-tax-calculator/", "Etsy & eBay Seller Tax Calculator", "Profit after fees, cost of goods and shipping, the tax it adds, and whether you get a 1099-K."),
    ("/self-employed-health-insurance-deduction-calculator/", "Self-Employed Health Insurance Deduction Calculator", "How much of your health, dental and long-term care premiums you can deduct, and the tax it saves."),
]
GUIDES = [
    ("/guides/quarterly-estimated-tax-due-dates/", "Quarterly Estimated Tax Due Dates for 2026 and 2027", "Every deadline, what happens if you miss one, and how to pay."),
    ("/guides/how-much-to-save-for-taxes-1099/", "How Much Should You Save for Taxes on 1099 Income?", "Real percentages by income level, worked out line by line."),
    ("/guides/gig-driver-taxes/", "Taxes for Rideshare and Delivery Drivers", "Uber, Lyft, DoorDash and Instacart: what you owe and what you can deduct."),
    ("/guides/1099-tax-write-offs/", "1099 Tax Write-Offs for Freelancers and Gig Workers", "25 deductions for 2026, and the records to keep for each."),
    ("/guides/2027-tax-brackets/", "2027 Tax Brackets and What Changes for the Self-Employed", "Official 2027 brackets and limits next to 2026."),
    ("/guides/new-tax-rules-gig-workers-2026/", "New Tax Rules for Gig Workers in 2026", "Tips and overtime deductions, Schedule 1-A, new 1099 limits and more."),
    ("/guides/sep-ira-vs-solo-401k/", "SEP IRA vs. Solo 401(k): Limits and Deadlines", "How much you can save for 2026 and 2027, with worked examples."),
]


def minify_css(css):
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    css = re.sub(r"\s+", " ", css)
    css = re.sub(r"\s*([{};,>])\s*", r"\1", css)
    return css.replace(";}", "}").strip()


# CSS and the calculator script go inside each page: one download instead of three, so pages show sooner on slow links.
CSS = minify_css(open(os.path.join(SRC, "assets", "site.css"), encoding="utf-8").read())
TAX_JS = open(os.path.join(SRC, "assets", "tax.js"), encoding="utf-8").read()


def url(path):
    return SITE_URL + path


def layout(meta, body, path):
    title = meta["title"]
    full_title = title if path == "/" else f"{title} | {SITE_NAME}"
    desc = meta.get("description", "")
    nav = "".join(
        f'<a href="{SITE_URL}{p}"{" aria-current=page" if p == path else ""}>{html.escape(n)}</a>' for n, p in NAV)
    mnav = "".join(f'<a href="{SITE_URL}{p}">{html.escape(t)}</a>' for p, t, _ in TOOLS) + f'<a href="{SITE_URL}/guides/">All guides</a>'
    side_tools = "".join(f'<li><a href="{SITE_URL}{p}">{html.escape(t)}</a></li>' for p, t, _ in TOOLS if p != path)
    side_guides = "".join(f'<li><a href="{SITE_URL}{p}">{html.escape(t)}</a></li>' for p, t, _ in GUIDES if p != path)
    crumbs = ""
    if path != "/":
        parts = [f'<a href="{SITE_URL}/">Home</a>']
        if path.startswith("/guides/") and path != "/guides/":
            parts.append(f'<a href="{SITE_URL}/guides/">Guides</a>')
        crumbs = '<div class="crumbs">' + " / ".join(parts) + "</div>"

    head_extra = ""
    if ADSENSE_CLIENT:
        head_extra += (f'<meta name="google-adsense-account" content="{ADSENSE_CLIENT}">\n'
                       f'<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={ADSENSE_CLIENT}" crossorigin="anonymous"></script>\n')
    if GA_ID:
        src = "gtm.js" if GA_ID.startswith("GTM-") else "gtag/js"
        cfg = "" if GA_ID.startswith("GTM-") else f"gtag('config','{GA_ID}');"
        # Analytics loads after the page has shown, so it never slows the first view on a slow phone link.
        head_extra += (f"<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments)}}gtag('js',new Date());{cfg}"
                       f"addEventListener('load',function(){{setTimeout(function(){{var s=document.createElement('script');s.async=1;"
                       f"s.src='https://www.googletagmanager.com/{src}?id={GA_ID}';document.head.appendChild(s)}},1)}})</script>\n")

    ld = []
    kind = meta.get("kind")
    if kind == "tool":
        ld.append({"@context": "https://schema.org", "@type": "WebApplication", "name": title, "url": url(path),
                   "description": desc, "applicationCategory": "FinanceApplication", "operatingSystem": "Any",
                   "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}})
    elif kind == "guide":
        ld.append({"@context": "https://schema.org", "@type": "Article", "headline": title, "description": desc,
                   "url": url(path), "dateModified": meta.get("updated", TODAY),
                   "author": ({"@type": "Person", "name": AUTHOR, "url": url("/about/")} if AUTHOR
                              else {"@type": "Organization", "name": SITE_NAME, "url": url("/about/")}),
                   "publisher": {"@type": "Organization", "name": SITE_NAME}})
    elif path == "/":
        ld.append({"@context": "https://schema.org", "@type": "WebSite", "name": SITE_NAME, "url": url("/")})
    faqs = re.findall(r'<details><summary>(.*?)</summary>(.*?)</details>', body, re.S)
    if faqs:
        ld.append({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": re.sub("<.*?>", "", q).strip(),
             "acceptedAnswer": {"@type": "Answer", "text": re.sub(r"\s+", " ", re.sub("<.*?>", "", a)).strip()}}
            for q, a in faqs]})
    ld_html = "".join(f'<script type="application/ld+json">{json.dumps(x)}</script>' for x in ld)

    updated = meta.get("updated")
    updated_html = f'<p class="updated">Updated {datetime.date.fromisoformat(updated).strftime("%B %-d, %Y")}</p>' if updated else ""

    body = body.replace('<script src="{{SITE}}/assets/tax.js"></script>', "<script>" + TAX_JS + "</script>")
    body = body.replace("{{SITE}}", SITE_URL).replace("{{EMAIL}}", CONTACT_EMAIL).replace("{{NAME}}", SITE_NAME)
    body = body.replace("{{UPDATED}}", updated_html)
    # Every "Sources:" line becomes a sources and fact-check box (helps readers and Google trust tax pages).
    def sources_box(m):
        when = datetime.date.fromisoformat(updated).strftime("%B %-d, %Y") if updated else None
        who = f"Written and checked by {html.escape(AUTHOR)}. " if AUTHOR else ""
        chk = f"Figures last checked against IRS and SSA publications on {when}. " if when else ""
        return (f'<aside class="sources-box" aria-label="Sources and fact check"><h2>Sources and fact check</h2>'
                f'<p>{m.group(1)}</p><p class="checked">{who}{chk}Found a mistake? '
                f'<a href="{SITE_URL}/contact/">Tell us</a> and we will fix it.</p></aside>')
    body = re.sub(r'<p class="sources">(.*?)</p>', sources_box, body, flags=re.S)

    band = ""
    if "<!--BAND-->" in body:
        band, body = body.split("<!--BAND-->", 1)
    sidebar = ""
    if meta.get("sidebar", True):
        sidebar = f'''<aside class="side"><div class="card"><h3>Free calculators</h3><ul>{side_tools}</ul>
<h3 style="margin-top:18px">Guides</h3><ul>{side_guides}</ul></div></aside>'''
        content = f'<div class="grid"><article>{crumbs}{body}</article>{sidebar}</div>'
    else:
        content = f"{crumbs}{body}"

    year = datetime.date.today().year
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(full_title)}</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{url(path)}">
<meta property="og:type" content="{"article" if kind == "guide" else "website"}">
<meta property="og:site_name" content="{SITE_NAME}">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:url" content="{url(path)}">
<meta property="og:image" content="{SITE_URL}/assets/og.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="msvalidate.01" content="C99909A7F5CE118C5712D96F6952C9E7">
<meta name="theme-color" content="#0a84ff">
<link rel="icon" href="{SITE_URL}/favicon.svg" type="image/svg+xml">
<style>{CSS}</style>
{head_extra}{ld_html}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site"><div class="wrap"><a class="logo" href="{SITE_URL}/">Gig<span>Tax</span>Kit</a><nav class="main">{nav}</nav><details class="menu"><summary>Menu</summary><nav>{mnav}</nav></details></div></header>
<main id="main">{('<div class="band"><div class="wrap">' + band + '</div></div>') if band else ''}<div class="wrap">{content}</div></main>
<footer class="site"><div class="wrap">
<p><a href="{SITE_URL}/about/">About</a><a href="{SITE_URL}/contact/">Contact</a><a href="{SITE_URL}/privacy-policy/">Privacy Policy</a><a href="{SITE_URL}/terms/">Terms &amp; Disclaimer</a><a href="{SITE_URL}/guides/">Guides</a></p>
<p>&copy; {year} {SITE_NAME}. Free estimates for US freelancers, contractors and gig workers. Not tax, legal or financial advice. Figures are for federal tax year 2026 and come from IRS and SSA publications.</p>
</div></footer>
</body>
</html>
'''


def build():
    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    shutil.copytree(os.path.join(SRC, "assets"), os.path.join(OUT, "assets"))
    for f in ("favicon.svg",):
        shutil.copy(os.path.join(SRC, f), os.path.join(OUT, f))
    static = os.path.join(SRC, "static")  # files served as-is at the site root (e.g. Search Console verification)
    for f in os.listdir(static) if os.path.isdir(static) else []:
        shutil.copy(os.path.join(static, f), os.path.join(OUT, f))
    pages = []
    for name in sorted(os.listdir(os.path.join(SRC, "pages"))):
        if not name.endswith(".html"):
            continue
        raw = open(os.path.join(SRC, "pages", name), encoding="utf-8").read()
        m = re.match(r"\s*<!--(.*?)-->", raw, re.S)
        meta = json.loads(m.group(1))
        body = raw[m.end():]
        path = meta["path"]
        if path == "/404":
            target = os.path.join(OUT, "404.html")
        else:
            target = os.path.join(OUT, path.strip("/"), "index.html")
            if meta.get("index", True):
                pages.append((path, meta.get("updated", TODAY)))
        os.makedirs(os.path.dirname(target), exist_ok=True)
        page = layout(meta, body, path)
        if SITE_URL == "__ROOT__":  # preview mode: relative links that work from plain files
            depth = os.path.relpath(target, OUT).count(os.sep)
            pre = "../" * depth
            page = page.replace("</title>", '</title>\n<meta name="claude:search" content="Preview of GigTaxKit, a website of free 2026 US tax calculators for freelancers and gig workers: self-employment tax, quarterly estimated payments, mileage deduction, hourly rate and 1099 vs W-2. Clean white pages with green accents, live results beside the inputs, and plain-English guides.">', 1)
            page = re.sub(r'__ROOT__/([^"\'?#]*?)/?(?=["\'?#])',
                          lambda m: pre + (m.group(1) + "/index.html" if m.group(1) and "." not in m.group(1).split("/")[-1] else (m.group(1) or "index.html")), page)
        open(target, "w", encoding="utf-8").write(page)

    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for p, d in sorted(pages):
        sm.append(f"<url><loc>{url(p)}</loc><lastmod>{d}</lastmod></url>")
    sm.append("</urlset>")
    open(os.path.join(OUT, "sitemap.xml"), "w").write("\n".join(sm) + "\n")
    open(os.path.join(OUT, "robots.txt"), "w").write(f"User-agent: *\nAllow: /\n\nSitemap: {url('/sitemap.xml')}\n")
    if ADSENSE_CLIENT:
        pub = ADSENSE_CLIENT.replace("ca-", "")
        open(os.path.join(OUT, "ads.txt"), "w").write(f"google.com, {pub}, DIRECT, f08c47fec0942fa0\n")
    open(os.path.join(OUT, ".nojekyll"), "w").write("")
    if os.path.exists(os.path.join(ROOT, "CNAME")):
        shutil.copy(os.path.join(ROOT, "CNAME"), os.path.join(OUT, "CNAME"))
    print(f"Built {len(pages)} pages into docs/ for {SITE_URL}")


if __name__ == "__main__":
    build()
