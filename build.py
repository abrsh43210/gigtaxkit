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
CONSENT_REGIONS = ("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH").split()
# ----------------------------------------

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = os.path.join(ROOT, "src"), os.path.join(ROOT, "docs")
TODAY = datetime.date.today().isoformat()

NAV = [("Tools", "/"), ("Self-employment tax", "/self-employment-tax-calculator/"),
       ("Quarterly taxes", "/quarterly-estimated-tax-calculator/"), ("Mileage", "/mileage-deduction-calculator/"),
       ("Guides", "/guides/")]

# Each tool: (path, title, one-line description, home page group). A tool with no group goes under "More calculators".
TOOL_GROUPS = ["What you owe", "Deductions", "New deductions for 2025-2028", "Rates and business choices", "State taxes", "More calculators"]
TOOLS = [
    ("/self-employment-tax-calculator/", "Self-Employment Tax Calculator", "Social Security, Medicare and federal income tax on 1099 income, with the QBI deduction.", "What you owe"),
    ("/quarterly-estimated-tax-calculator/", "Quarterly Estimated Tax Calculator", "What to pay each quarter, using the IRS safe-harbor rules.", "What you owe"),
    ("/driver-tax-calculator/", "Rideshare & Delivery Driver Tax Calculator", "Uber, Lyft and DoorDash: tax on your driving and what to save each week.", "What you owe"),
    ("/mileage-deduction-calculator/", "Mileage Deduction Calculator", "Standard mileage vs. actual expenses, and how much tax it saves.", "Deductions"),
    ("/freelance-hourly-rate-calculator/", "Freelance Hourly Rate Calculator", "The rate you need to hit a take-home goal after tax and unpaid time.", "Rates and business choices"),
    ("/1099-vs-w2-calculator/", "1099 vs. W-2 Job Calculator", "Compare a contract rate with a salary offer, side by side.", "Rates and business choices"),
    ("/tips-deduction-calculator/", "Tips Deduction Calculator", "How much of your tips you can deduct, up to $25,000, and the tax it saves.", "New deductions for 2025-2028"),
    ("/llc-vs-s-corp-calculator/", "LLC vs. S Corp Calculator", "Whether an S corp saves you tax after payroll and extra costs.", "Rates and business choices"),
    ("/home-office-deduction-calculator/", "Home Office Deduction Calculator", "Simplified vs. regular method, and the tax each one saves.", "Deductions"),
    ("/estimated-tax-penalty-calculator/", "Estimated Tax Penalty Calculator", "What missed or late 2026 quarterly payments will cost you.", "What you owe"),
    ("/overtime-deduction-calculator/", "Overtime Deduction Calculator", "How much of your overtime pay you can deduct, up to $12,500, and the tax it saves.", "New deductions for 2025-2028"),
    ("/senior-deduction-calculator/", "Senior Deduction Calculator (65+)", "The new extra $6,000 deduction for people 65 and older, after the income limit.", "New deductions for 2025-2028"),
    ("/car-loan-interest-deduction/", "Car Loan Interest Deduction Checker", "Whether your new-car loan qualifies, and how drivers should split the interest.", "New deductions for 2025-2028"),
    ("/etsy-ebay-seller-tax-calculator/", "Etsy & eBay Seller Tax Calculator", "Profit after fees, cost of goods and shipping, the tax it adds, and whether you get a 1099-K.", "What you owe"),
    ("/self-employed-health-insurance-deduction-calculator/", "Self-Employed Health Insurance Deduction Calculator", "How much of your health, dental and long-term care premiums you can deduct, and the tax it saves.", "Deductions"),
    ("/self-employed-earned-income-credit-calculator/", "Earned Income Credit Calculator for the Self-Employed", "Your EITC on gig and 1099 income, and how much of your self-employment tax it covers.", "What you owe"),
    ("/california-self-employment-tax-calculator/", "California 1099 Tax Calculator", "State income tax on freelance and gig income, and California's uneven quarterly payments.", "State taxes"),
    ("/new-york-self-employment-tax-calculator/", "New York 1099 Tax Calculator", "State and New York City income tax, the city business tax and the MTA tax on freelance and gig income.", "State taxes"),
    ("/pennsylvania-self-employment-tax-calculator/", "Pennsylvania 1099 Tax Calculator", "The 3.07% state tax, your local earned income tax, and Philadelphia's NPT and BIRT.", "State taxes"),
    ("/illinois-self-employment-tax-calculator/", "Illinois 1099 Tax Calculator", "The flat 4.95% tax on freelance and gig profit, after your exemption and property tax credit.", "State taxes"),
    ("/new-jersey-self-employment-tax-calculator/", "New Jersey 1099 Tax Calculator", "State tax on 1099 profit, without the federal breaks New Jersey ignores.", "State taxes"),
    ("/georgia-self-employment-tax-calculator/", "Georgia 1099 Tax Calculator", "The new 4.99% rate for 2026, larger deductions and the $1,750 tips exclusion.", "State taxes"),
    ("/north-carolina-self-employment-tax-calculator/", "North Carolina 1099 Tax Calculator", "State tax at 3.99% for 2026, the child deduction, and the lower 2027 rate.", "State taxes"),
]
GUIDES = [
    ("/guides/quarterly-estimated-tax-due-dates/", "Quarterly Estimated Tax Due Dates for 2026 and 2027", "Every deadline, what happens if you miss one, and how to pay."),
    ("/guides/how-much-to-save-for-taxes-1099/", "How Much Should You Save for Taxes on 1099 Income?", "Real percentages by income level, worked out line by line."),
    ("/guides/gig-driver-taxes/", "Taxes for Rideshare and Delivery Drivers", "Uber, Lyft, DoorDash and Instacart: what you owe and what you can deduct."),
    ("/guides/uber-driver-taxes/", "Uber Driver Taxes for 2026", "Why your 1099-K is higher than your deposits, and how to deduct Uber's fees, miles and tips."),
    ("/guides/doordash-taxes/", "DoorDash Taxes for 2026", "Your 1099-NEC, the $2,000 limit, tips and mileage for Dashers."),
    ("/guides/lyft-driver-taxes/", "Lyft Driver Taxes for 2026", "1099-K limits by state, the annual summary and Express Drive rentals."),
    ("/guides/instacart-shopper-taxes/", "Instacart Shopper Taxes for 2026", "Where your 1099 is, what counts as a tip, and why shoppers should save more."),
    ("/guides/1099-tax-write-offs/", "1099 Tax Write-Offs for Freelancers and Gig Workers", "25 deductions for 2026, and the records to keep for each."),
    ("/guides/2027-tax-brackets/", "2027 Tax Brackets and What Changes for the Self-Employed", "Official 2027 brackets and limits next to 2026."),
    ("/guides/no-income-tax-states-freelancers/", "No-Income-Tax States: What Freelancers Still Owe", "Nine states skip income tax. New Hampshire, Washington and Tennessee tax the business instead."),
    ("/guides/texas-freelancer-taxes/", "Texas Taxes for Freelancers and Gig Drivers", "No income tax, but some services carry sales tax and LLCs file a yearly report."),
    ("/guides/florida-freelancer-taxes/", "Florida Taxes for Freelancers and Gig Drivers", "The April 1 equipment return, the May 1 LLC report and the few taxable services."),
    ("/guides/new-tax-rules-gig-workers-2026/", "New Tax Rules for Gig Workers in 2026", "Tips and overtime deductions, Schedule 1-A, new 1099 limits and more."),
    ("/guides/january-15-estimated-tax-payment/", "January 15, 2027: Your Last Estimated Tax Payment for 2026", "Who has to pay, how much, when you can skip it and how to pay."),
    ("/guides/1099-forms-explained/", "1099 Forms Explained: NEC, K and MISC for 2026 Income", "Which forms you get, when they arrive, and what to do if one is wrong or missing."),
    ("/guides/tax-filing-checklist/", "Tax Filing Checklist for Freelancers and Gig Drivers", "What to gather, which forms you need and the dates to know for your 2026 return."),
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
STATE_JS = open(os.path.join(SRC, "assets", "state.js"), encoding="utf-8").read()  # only on the state tax pages
EITC_JS = open(os.path.join(SRC, "assets", "eitc.js"), encoding="utf-8").read()  # only on the earned income credit page


# Blocks that several pages share.
SPOUSE = """<div id="spouse-wrap" hidden><label for="spouse">Spouse's W-2 wages <span class="hint">0 if none</span></label><div class="money"><input id="spouse" inputmode="decimal" value="0"></div></div>"""
MORE = """<details class="more-ded"><summary>More deductions: tips, health insurance, retirement, age 65+</summary>
  <div class="fields">
    <div><label for="xtips">Tips included in your profit <span class="hint">Tipped jobs only, such as driving and delivery</span></label><div class="money"><input id="xtips" inputmode="decimal" value="0"></div></div>
    <div><label for="xadj">Health insurance and SEP or solo 401(k) <span class="hint">The deductible amounts for the year, added together</span></label><div class="money"><input id="xadj" inputmode="decimal" value="0"></div></div>
    <div><label for="x65">People 65 or older on the return <span class="hint">You, and your spouse if filing jointly</span></label><select id="x65"><option value="0">None</option><option value="1">One</option><option value="2">Two (joint return)</option></select></div>
  </div></details>"""
# Estimated tax deadlines. Every <span data-next-due> on a page shows the first one that has not passed.
DUE_DATES = [("2026-04-15", "April 15, 2026", "first", 2026), ("2026-06-15", "June 15, 2026", "second", 2026),
             ("2026-09-15", "September 15, 2026", "third", 2026), ("2027-01-15", "January 15, 2027", "fourth", 2026),
             ("2027-04-15", "April 15, 2027", "first", 2027), ("2027-06-15", "June 15, 2027", "second", 2027),
             ("2027-09-15", "September 15, 2027", "third", 2027), ("2028-01-18", "January 18, 2028", "fourth", 2027)]
DUE_JS = ("<script>(function(){var D=" + json.dumps(DUE_DATES, separators=(",", ":")) + ",n=new Date(),t=n.getFullYear()+'-'+('0'+(n.getMonth()+1)).slice(-2)+'-'+('0'+n.getDate()).slice(-2),"
          "d=D.filter(function(x){return x[0]>=t})[0];if(!d)return;[['data-next-due',1],['data-next-nth',2],['data-next-year',3]].forEach(function(a){"
          "document.querySelectorAll('['+a[0]+']').forEach(function(e){e.textContent=d[a[1]]})})})()</script>")


def next_due():
    """The next deadline on the day of the build; DUE_JS keeps it right after that."""
    return next((d for d in DUE_DATES if d[0] >= TODAY), DUE_DATES[-1])


def group_of(tool):
    return tool[3] if len(tool) > 3 and tool[3] in TOOL_GROUPS else TOOL_GROUPS[-1]


def card(path, title, desc):
    return f'<a class="card" href="{SITE_URL}{path}"><h3>{html.escape(title)}</h3><p>{html.escape(desc)}</p></a>'


def tool_cards():
    out = ""
    for g in TOOL_GROUPS:
        cards = "".join(card(t[0], t[1].replace(" Calculator", ""), t[2]) for t in TOOLS if group_of(t) == g)
        if cards:
            out += f'<h3 class="group">{html.escape(g)}</h3><div class="cards tools">{cards}</div>'
    return out


# The home page shows these guides only, so it stays short on a phone. The guides page and the footer list them all.
HOME_GUIDES = ["/guides/january-15-estimated-tax-payment/", "/guides/tax-filing-checklist/", "/guides/1099-forms-explained/",
               "/guides/1099-tax-write-offs/", "/guides/how-much-to-save-for-taxes-1099/", "/guides/new-tax-rules-gig-workers-2026/"]


def top_guides():
    by = {g[0]: g for g in GUIDES}
    return ('<div class="cards">' + "".join(card(*by[p][:3]) for p in HOME_GUIDES) + "</div>"
            f'<p><a href="{SITE_URL}/guides/">See all {len(GUIDES)} guides</a></p>')


def guide_cards():
    return '<div class="cards">' + "".join(card(*g[:3]) for g in GUIDES) + "</div>"


def url(path):
    return SITE_URL + path


def layout(meta, body, path):
    title = meta["title"]
    full_title = title if path == "/" or len(title) + len(SITE_NAME) + 3 > 60 else f"{title} | {SITE_NAME}"  # Google cuts titles at about 60 letters
    desc = meta.get("description", "")
    nav = "".join(
        f'<a href="{SITE_URL}{p}"{" aria-current=page" if p == path else ""}>{html.escape(n)}</a>' for n, p in NAV)
    mnav = f'<a href="{SITE_URL}/guides/">All guides</a>'
    for g in TOOL_GROUPS:
        links = "".join(f'<a href="{SITE_URL}{t[0]}">{html.escape(t[1].replace(" Calculator", ""))}</a>' for t in TOOLS if group_of(t) == g)
        mnav += f'<b>{html.escape(g)}</b>{links}' if links else ""
    # The sidebar stays short enough to fit on screen: tools of the same kind first. The footer links to everything.
    here = next((group_of(t) for t in TOOLS if t[0] == path), TOOL_GROUPS[0])
    near = sorted((t for t in TOOLS if t[0] != path), key=lambda t: group_of(t) != here)[:6]
    link = lambda t: f'<li><a href="{SITE_URL}{t[0]}">{html.escape(t[1])}</a></li>'
    side_tools = "".join(map(link, near)) + f'<li><a class="all" href="{SITE_URL}/#calculators">All {len(TOOLS)} calculators</a></li>'
    side_guides = "".join(map(link, [g for g in GUIDES if g[0] != path][:3])) + f'<li><a class="all" href="{SITE_URL}/guides/">All guides</a></li>'
    foot_tools, foot_guides = "".join(map(link, TOOLS)), "".join(map(link, GUIDES))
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
        # In the EEA, UK and Switzerland, analytics and ad cookies stay off unless a consent message turns them on.
        consent = "gtag('consent','default'," + json.dumps({"ad_storage": "denied", "ad_user_data": "denied", "ad_personalization": "denied",
                   "analytics_storage": "denied", "region": CONSENT_REGIONS}, separators=(",", ":")) + ");"
        head_extra += (f"<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments)}}{consent}gtag('js',new Date());{cfg}"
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
    if path not in ("/", "/404"):
        trail = [("Home", "/")] + ([("Guides", "/guides/")] if path.startswith("/guides/") and path != "/guides/" else []) + [(title, path)]
        ld.append({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": n, "item": url(p)} for i, (n, p) in enumerate(trail)]})

    updated = meta.get("updated")
    updated_html = f'<p class="updated">Updated {datetime.date.fromisoformat(updated).strftime("%B %-d, %Y")}</p>' if updated else ""

    body = body.replace('<script src="{{SITE}}/assets/tax.js"></script>', "<script>" + TAX_JS + "</script>")
    body = body.replace('<script src="{{SITE}}/assets/state.js"></script>', "<script>" + STATE_JS + "</script>")
    body = body.replace('<script src="{{SITE}}/assets/eitc.js"></script>', "<script>" + EITC_JS + "</script>")
    nd = next_due()
    body = (body.replace("{{SPOUSE}}", SPOUSE).replace("{{MORE}}", MORE)
            .replace("{{TOOL_CARDS}}", tool_cards()).replace("{{GUIDE_CARDS}}", guide_cards()).replace("{{TOP_GUIDES}}", top_guides())
            .replace("{{NEXT_DUE}}", f"<span data-next-due>{nd[1]}</span>").replace("{{NEXT_NTH}}", f"<span data-next-nth>{nd[2]}</span>")
            .replace("{{NEXT_YEAR}}", f"<span data-next-year>{nd[3]}</span>"))
    if "data-next-due" in body:
        body += DUE_JS
    body = body.replace("{{SITE}}", SITE_URL).replace("{{EMAIL}}", CONTACT_EMAIL).replace("{{NAME}}", SITE_NAME)
    body = body.replace("{{UPDATED}}", updated_html)
    # Read the FAQs only after the placeholders are filled in, so Google gets the real dates.
    faqs = re.findall(r'<details><summary>(.*?)</summary>(.*?)</details>', body, re.S)
    if faqs:
        ld.append({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": re.sub("<.*?>", "", q).strip(),
             "acceptedAnswer": {"@type": "Answer", "text": re.sub(r"\s+", " ", re.sub("<.*?>", "", a)).strip()}}
            for q, a in faqs]})
    ld_html = "".join(f'<script type="application/ld+json">{json.dumps(x)}</script>' for x in ld)
    # Every "Sources:" line becomes a sources and fact-check box (helps readers and Google trust tax pages).
    def sources_box(m):
        when = datetime.date.fromisoformat(updated).strftime("%B %-d, %Y") if updated else None
        who = f"Written and checked by {html.escape(AUTHOR)}. " if AUTHOR else ""
        chk = f"Figures last checked against {html.escape(meta.get("checked_with", "IRS and SSA publications"))} on {when}. " if when else ""
        return (f'<aside class="sources-box" aria-label="Sources and fact check"><h2>Sources and fact check</h2>'
                f'<p>{m.group(1)}</p><p class="checked">{who}{chk}Found a mistake? '
                f'<a href="{SITE_URL}/contact/">Tell us</a> and we will fix it. See <a href="{SITE_URL}/how-we-calculate/">how we calculate</a>.</p></aside>')
    body = re.sub(r'<p class="sources">(.*?)</p>', sources_box, body, flags=re.S)

    # A table wider than the phone screen scrolls inside its own box instead of stretching the page.
    body = re.sub(r"<table>.*?</table>", lambda m: f'<div class="tablewrap">{m.group(0)}</div>', body, flags=re.S)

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
<link rel="apple-touch-icon" href="{SITE_URL}/assets/icon-180.png">
<style>{CSS}</style>
{head_extra}{ld_html}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site"><div class="wrap"><a class="logo" href="{SITE_URL}/">Gig<span>Tax</span>Kit</a><nav class="main" aria-label="Main">{nav}</nav><details class="menu"><summary>Menu</summary><nav aria-label="Menu">{mnav}</nav></details></div></header>
<main id="main">{('<div class="band"><div class="wrap">' + band + '</div></div>') if band else ''}<div class="wrap">{content}</div></main>
<footer class="site"><div class="wrap">
<div class="foot-links"><nav aria-label="All calculators"><h2>Calculators</h2><ul>{foot_tools}</ul></nav><nav aria-label="All guides"><h2>Guides</h2><ul>{foot_guides}</ul></nav></div>
<p><a href="{SITE_URL}/about/">About</a><a href="{SITE_URL}/how-we-calculate/">How we calculate</a><a href="{SITE_URL}/contact/">Contact</a><a href="{SITE_URL}/privacy-policy/">Privacy Policy</a><a href="{SITE_URL}/terms/">Terms &amp; Disclaimer</a></p>
<p>&copy; {year} {SITE_NAME}. Free estimates for US freelancers, contractors and gig workers. Not tax, legal or financial advice. Federal figures are for tax years 2026 and 2027 and come from IRS and SSA publications. State figures come from each state's tax agency.</p>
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
