# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: core.spec.ts >> AC07/08/09/11/12/22 one contributor approval gates explicit publication and member snapshots
- Location: frontend\e2e\core.spec.ts:175:1

# Error details

```
Test timeout of 90000ms exceeded.
```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - link "Skip to content" [ref=e2] [cursor=pointer]:
    - /url: "#main"
  - button "Open Next.js Dev Tools" [ref=e8] [cursor=pointer]
  - alert [ref=e12]
  - generic [ref=e13]:
    - complementary [ref=e14]:
      - link "Grace Community Church · Rooted home" [ref=e15] [cursor=pointer]:
        - /url: /dashboard?church=10000000-0000-4000-8000-000000000001
        - strong [ref=e17]: Grace Community Church
        - generic [ref=e18]: Rooted Together
      - paragraph [ref=e19]: WORKSPACE
      - navigation "Workspace" [ref=e20]:
        - link "Dashboard" [ref=e21] [cursor=pointer]:
          - /url: /dashboard?church=10000000-0000-4000-8000-000000000001
        - link "Study Studio" [ref=e23] [cursor=pointer]:
          - /url: /studies?church=10000000-0000-4000-8000-000000000001
        - link "People & Groups" [ref=e25] [cursor=pointer]:
          - /url: /people?church=10000000-0000-4000-8000-000000000001
        - link "Calendar & Publishing" [ref=e27] [cursor=pointer]:
          - /url: /calendar?church=10000000-0000-4000-8000-000000000001
        - link "Engagement" [ref=e29] [cursor=pointer]:
          - /url: /engagement?church=10000000-0000-4000-8000-000000000001
        - link "Church Settings" [ref=e31] [cursor=pointer]:
          - /url: /settings/church?church=10000000-0000-4000-8000-000000000001
          - generic [aria-hidden] [ref=e32]: ⚙
          - text: Church Settings
      - generic [ref=e33]:
        - link "c contributor Church team · account" [ref=e34] [cursor=pointer]:
          - /url: /user?church=10000000-0000-4000-8000-000000000001
          - generic [ref=e35]: c
          - generic [ref=e36]:
            - strong [ref=e37]: contributor
            - generic [ref=e38]: Church team · account
        - link "New workspace / invitation →" [ref=e39] [cursor=pointer]:
          - /url: /onboarding
        - button "Sign out" [ref=e40] [cursor=pointer]
    - generic [ref=e41]:
      - banner [ref=e42]:
        - generic [ref=e43]:
          - generic [ref=e44]: Church workspace
          - combobox "Church workspace" [ref=e45]:
            - option "Grace Community Church" [selected]
        - generic [ref=e46]:
          - textbox "Search studies" [ref=e48]:
            - /placeholder: Search studies… Ctrl K
          - button "Notifications · 2" [ref=e50] [cursor=pointer]
      - main [ref=e51]:
        - generic [ref=e52]:
          - generic [ref=e53]:
            - paragraph [ref=e54]: Grace Community Church
            - heading "A growing church. A shared purpose." [level=1] [ref=e55]
            - paragraph [ref=e56]: Prepare your studies. See how your church is responding.
          - link "＋ Create a study" [ref=e58] [cursor=pointer]:
            - /url: /studies?church=10000000-0000-4000-8000-000000000001
        - generic [ref=e59]:
          - generic [ref=e60]:
            - paragraph [ref=e61]: This week’s discipleship focus
            - heading "A shared purpose. A faithful next step." [level=2] [ref=e62]
            - paragraph [ref=e63]: Prepare thoughtful studies that help your church grow together.
            - link "Continue this week’s studies →" [ref=e64] [cursor=pointer]:
              - /url: /studies?church=10000000-0000-4000-8000-000000000001
          - generic [ref=e65]:
            - heading "Needs your attention" [level=3] [ref=e66]
            - paragraph [ref=e67]: 0 studies are waiting for review.
            - paragraph [ref=e68]: 0 publishing issues need attention.
            - link "Review publishing queue →" [ref=e69] [cursor=pointer]:
              - /url: /reviews?church=10000000-0000-4000-8000-000000000001
        - region [ref=e70]:
          - generic [ref=e71]:
            - generic [ref=e72]:
              - heading "Study Preparation" [level=2] [ref=e73]
              - paragraph [ref=e74]: Church studies · Nov 22–Nov 28 · America/New_York
            - generic [ref=e75]:
              - button "Previous week" [ref=e76] [cursor=pointer]: ←
              - button "This week" [ref=e77] [cursor=pointer]
              - button "Next week" [ref=e78] [cursor=pointer]: →
          - generic [ref=e79]:
            - generic [ref=e80]:
              - paragraph [ref=e81]: Weekly Readiness
              - generic [ref=e82]:
                - text: "0"
                - generic [ref=e83]: / 0
              - paragraph [ref=e84]: No studies planned this week
              - link "Open this week →" [ref=e85] [cursor=pointer]:
                - /url: /studies?church=10000000-0000-4000-8000-000000000001
            - generic [ref=e86]:
              - paragraph [ref=e87]: Review Queue
              - generic [ref=e88]: "0"
              - paragraph [ref=e89]: Awaiting approval · 0 assigned to you
              - link "Review studies →" [ref=e90] [cursor=pointer]:
                - /url: /studies?church=10000000-0000-4000-8000-000000000001
            - generic [ref=e91]:
              - paragraph [ref=e92]: Publication Readiness
              - generic [ref=e93]: "0"
              - paragraph [ref=e94]: Ready to publish · 0 scheduled
              - link "Open publication →" [ref=e95] [cursor=pointer]:
                - /url: /studies?church=10000000-0000-4000-8000-000000000001
          - generic [ref=e96]:
            - generic [ref=e97]:
              - heading "Your week, at a glance" [level=2] [ref=e98]
              - generic [ref=e99]: 0 study dates
            - paragraph [ref=e100]:
              - text: No studies planned for these dates.
              - link "Add a study →" [ref=e101] [cursor=pointer]:
                - /url: /studies?church=10000000-0000-4000-8000-000000000001
        - region [ref=e102]:
          - generic [ref=e103]:
            - generic [ref=e104]:
              - heading "Member Engagement" [level=2] [ref=e105]
              - paragraph [ref=e106]: A view of how your church responds to published studies.
            - link "View Study Engagement →" [ref=e107] [cursor=pointer]:
              - /url: /engagement?church=10000000-0000-4000-8000-000000000001
          - paragraph [ref=e109]: No published studies yet. Member engagement will appear after a study is shared.
        - paragraph [ref=e110]: Updated 11/27/2026, 5:55:23 AM · Refreshes when you return to this window.
  - button "Open Study Co-Writer" [ref=e111] [cursor=pointer]
```