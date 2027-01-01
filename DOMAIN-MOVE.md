# Moving to whatgigsowe.com

The branch with this file already holds the new name, the `CNAME` file and the rebuilt site. **Don't merge it before step 4.** Every link on the pages points to whatgigsowe.com, so merging early would break the live site.

Allow about a day, because DNS and the HTTPS certificate can each take up to 24 hours.

1. **Buy whatgigsowe.com**, in Abraham's own name, with auto-renew on. Check that it is still free first; it was on January 1, 2027.
2. **Verify the domain with GitHub.** On github.com, open your profile Settings (not the repository's) > Pages > Add a domain. Add the TXT record it shows at the registrar, wait, press Verify, and keep the record. This stops anyone else from claiming the domain on GitHub Pages.
3. **Point the domain at GitHub.**
   1. In the repository, open Settings > Pages, type `whatgigsowe.com` under Custom domain and press Save. The old github.io address should start sending visitors to the new domain, so do the next part straight away.
   2. At the registrar, delete any parking records and add the records below. Don't add a wildcard (`*`) record.

   | Type | Name | Value |
   |---|---|---|
   | A | @ | 185.199.108.153 |
   | A | @ | 185.199.109.153 |
   | A | @ | 185.199.110.153 |
   | A | @ | 185.199.111.153 |
   | AAAA | @ | 2606:50c0:8000::153 |
   | AAAA | @ | 2606:50c0:8001::153 |
   | AAAA | @ | 2606:50c0:8002::153 |
   | AAAA | @ | 2606:50c0:8003::153 |
   | CNAME | www | abrsh43210.github.io |

   3. Wait until the Pages screen says the DNS check passed, then tick Enforce HTTPS.
4. **Merge the pull request** the same day. If main has moved on since, bring the branch up to date first:

   ```
   git merge origin/main        # for conflicts inside docs/, keep either side; the rebuild replaces them
   grep -rn "GigTaxKit" src build.py    # change any new ones to {{NAME}}
   node tests/check.js && python3 build.py
   ```

5. **Check the live site.** `https://whatgigsowe.com/`, one calculator and `/sitemap.xml` should open. These should each answer 301 and end on the new domain:

   ```
   curl -sIL https://abrsh43210.github.io/gigtaxkit/guides/ | grep -iE "^(HTTP|location)"
   curl -sIL https://www.whatgigsowe.com/ | grep -iE "^(HTTP|location)"
   ```

6. **Google Search Console.** Add `https://whatgigsowe.com/` as a URL-prefix property, from the same Google account. The verification file is already on the site. Submit `https://whatgigsowe.com/sitemap.xml`. Google's Change of Address tool won't work here, because it doesn't accept an address with a folder such as `github.io/gigtaxkit/`; the redirects do that job. Keep the old property so you can watch the pages move over.
7. **Bing Webmaster Tools.** Add `https://whatgigsowe.com/` (the verification tag is already on every page) and submit the sitemap.
8. **Analytics.** The tag stays the same. In GA4, open Admin > Data streams, and change the stream's website address and name.
9. **Afterwards.** Update links on any profile or post that uses the old address, and apply to AdSense with `whatgigsowe.com`. Keep the repository name and the GitHub account as they are, since the redirect from the old address depends on them.

## If something goes wrong

Revert the merge on main, and remove the custom domain in Settings > Pages. The site is then back at the github.io address under the old name.

Sources: GitHub Docs on [managing](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) and [verifying](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages) a custom domain; Google's [Change of Address](https://support.google.com/webmasters/answer/9370220) help page.
