transforming (1) node_modules/@builder.io/qwik/dist/qwikloader.jssrc/components/crm/InboxCompose.tsx:45:8 - error TS17008: JSX element 'form' has no corresponding closing tag.

45       <form onSubmit$={handleSubmit}>
          ~~~~

src/components/crm/InboxCompose.tsx:84:26 - error TS1127: Invalid character.

84             placeholder={\`Message...\`}

src/components/crm/InboxCompose.tsx:84:40 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

84             placeholder={\`Message...\`}
                                          ~

src/components/crm/InboxCompose.tsx:91:11 - error TS1382: Unexpected token. Did you mean `{'>'}` or `&gt;`?

91           ></textarea>
             ~

src/components/crm/InboxCompose.tsx:91:14 - error TS17002: Expected corresponding JSX closing tag for 'div'.

91           ></textarea>
                ~~~~~~~~

src/components/crm/InboxCompose.tsx:106:7 - error TS1005: ')' expected.

106       </form>
          ~~

src/components/crm/InboxCompose.tsx:107:5 - error TS1109: Expression expected.

107     </div>
        ~~

src/components/crm/InboxCompose.tsx:108:3 - error TS1109: Expression expected.

108   );
      ~

src/components/crm/InboxCompose.tsx:109:1 - error TS1128: Declaration or statement expected.

109 });
    ~

src/components/crm/InboxCompose.tsx:109:2 - error TS1128: Declaration or statement expected.

109 });
     ~

src/components/crm/InboxMessageBubble.tsx:35:17 - error TS1127: Invalid character.

35     <div style={\`

src/components/crm/InboxMessageBubble.tsx:35:18 - error TS1003: Identifier expected.

 35     <div style={\`
                     ~
 36       display: flex;
    ~~~~~~~~~~~~~~~~~~~~
...
 75 });
    ~~~
 76

src/components/crm/InboxMessageBubble.tsx:76:1 - error TS1160: Unterminated template literal.

76

src/components/crm/InboxSidebar.tsx:70:21 - error TS1127: Invalid character.

70                   ? \`\${c.outreach_status || "new"} · \${c.platform}\`

src/components/crm/InboxSidebar.tsx:71:49 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

71                   : (c.outreach_status || "new")}
                                                   ~

src/components/crm/InboxThread.tsx:97:33 - error TS1127: Invalid character.

97             onClick$={() => nav(\`/dashboard/crm/\${c.id}\`)}

src/components/crm/InboxThread.tsx:97:61 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

97             onClick$={() => nav(\`/dashboard/crm/\${c.id}\`)}
                                                               ~

src/components/crm/InboxThread.tsx:99:11 - error TS1382: Unexpected token. Did you mean `{'>'}` or `&gt;`?

99           >
             ~

src/components/crm/InboxThread.tsx:101:13 - error TS17002: Expected corresponding JSX closing tag for 'div'.

101           </button>
                ~~~~~~

src/components/crm/InboxThread.tsx:108:7 - error TS1005: ')' expected.

108       {/*Message thread*/}
          ~

src/components/crm/InboxThread.tsx:144:5 - error TS1128: Declaration or statement expected.

144     </div>
        ~~

src/components/crm/InboxThread.tsx:145:3 - error TS1109: Expression expected.

145   );
      ~

src/components/crm/InboxThread.tsx:146:1 - error TS1128: Declaration or statement expected.

146 });
    ~

src/components/crm/InboxThread.tsx:146:2 - error TS1128: Declaration or statement expected.

146 });
     ~

src/routes/dashboard/crm/[id]/index.tsx:407:61 - error TS1127: Invalid character.

407                   {c.job_title ? c.job_title + (c.company ? \` at \${c.company}\` : '') : (c.company || 'Unknown Company')}

src/routes/dashboard/crm/[id]/index.tsx:407:123 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

407                   {c.job_title ? c.job_title + (c.company ? \` at \${c.company}\` : '') : (c.company || 'Unknown Company')}
                                                                                                                              ~

src/routes/dashboard/crm/[id]/index.tsx:417:54 - error TS1127: Invalid character.

417                   <div class="score-bar-fill" style={\`width:\${Math.min(100, Math.max(0, c.lead_score || 0))}%\`}></div>

src/routes/dashboard/crm/[id]/index.tsx:417:114 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

417                   <div class="score-bar-fill" style={\`width:\${Math.min(100, Math.max(0, c.lead_score || 0))}%\`}></div>
                                                                                                                     ~

src/routes/dashboard/crm/[id]/index.tsx:417:115 - error TS1382: Unexpected token. Did you mean `{'>'}` or `&gt;`?

417                   <div class="score-bar-fill" style={\`width:\${Math.min(100, Math.max(0, c.lead_score || 0))}%\`}></div>
                                                                                                                      ~

src/routes/dashboard/crm/[id]/index.tsx:438:116 - error TS1127: Invalid character.

438               <div class="meta-row"><span class="meta-label">Platform</span><span class="meta-value">{c.platform ? \`\${c.platform} / \${c.platform_username || ''}\` : '—'}</span></div>

src/routes/dashboard/crm/[id]/index.tsx:438:172 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

438               <div class="meta-row"><span class="meta-label">Platform</span><span class="meta-value">{c.platform ? \`\${c.platform} / \${c.platform_username || ''}\` : '—'}</span></div>
                                                                                                                                                                               ~

src/routes/dashboard/crm/[id]/index.tsx:466:32 - error TS1127: Invalid character.

466                 <button class={\`outreach-btn \${activeOutreach.value === 'email' ? 'active' : ''}\`} onClick$={() => activeOutreach.value = 'email'}>Email Draft</button>

src/routes/dashboard/crm/[id]/index.tsx:466:101 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

466                 <button class={\`outreach-btn \${activeOutreach.value === 'email' ? 'active' : ''}\`} onClick$={() => activeOutreach.value = 'email'}>Email Draft</button>
                                                                                                        ~

src/routes/dashboard/crm/[id]/index.tsx:466:150 - error TS1382: Unexpected token. Did you mean `{'>'}` or `&gt;`?

466                 <button class={\`outreach-btn \${activeOutreach.value === 'email' ? 'active' : ''}\`} onClick$={() => activeOutreach.value = 'email'}>Email Draft</button>
                                                                                                                                                         ~

src/routes/dashboard/crm/[id]/index.tsx:466:164 - error TS17002: Expected corresponding JSX closing tag for 'div'.

466                 <button class={\`outreach-btn \${activeOutreach.value === 'email' ? 'active' : ''}\`} onClick$={() => activeOutreach.value = 'email'}>Email Draft</button>
                                                                                                                                                                       ~~~~~~

src/routes/dashboard/crm/[id]/index.tsx:467:32 - error TS1127: Invalid character.

467                 <button class={\`outreach-btn \${activeOutreach.value === 'dm' ? 'active' : ''}\`} onClick$={() => activeOutreach.value = 'dm'}>Social DM</button>

src/routes/dashboard/crm/[id]/index.tsx:467:98 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

467                 <button class={\`outreach-btn \${activeOutreach.value === 'dm' ? 'active' : ''}\`} onClick$={() => activeOutreach.value = 'dm'}>Social DM</button>
                                                                                                     ~

src/routes/dashboard/crm/[id]/index.tsx:467:144 - error TS1382: Unexpected token. Did you mean `{'>'}` or `&gt;`?

467                 <button class={\`outreach-btn \${activeOutreach.value === 'dm' ? 'active' : ''}\`} onClick$={() => activeOutreach.value = 'dm'}>Social DM</button>
                                                                                                                                                   ~

src/routes/dashboard/crm/[id]/index.tsx:467:156 - error TS17002: Expected corresponding JSX closing tag for 'div'.

467                 <button class={\`outreach-btn \${activeOutreach.value === 'dm' ? 'active' : ''}\`} onClick$={() => activeOutreach.value = 'dm'}>Social DM</button>
                                                                                                                                                               ~~~~~~

src/routes/dashboard/crm/[id]/index.tsx:474:64 - error TS1127: Invalid character.

474                 <button class="btn-send" onClick$={() => alert(\`Sending \${activeOutreach.value} (Mock)\`)}>

src/routes/dashboard/crm/[id]/index.tsx:474:108 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

474                 <button class="btn-send" onClick$={() => alert(\`Sending \${activeOutreach.value} (Mock)\`)}>
                                                                                                               ~

src/routes/dashboard/crm/[id]/index.tsx:474:109 - error TS1382: Unexpected token. Did you mean `{'>'}` or `&gt;`?

474                 <button class="btn-send" onClick$={() => alert(\`Sending \${activeOutreach.value} (Mock)\`)}>
                                                                                                                ~

src/routes/dashboard/crm/[id]/index.tsx:476:19 - error TS17002: Expected corresponding JSX closing tag for 'div'.

476                 </button>
                      ~~~~~~

src/routes/dashboard/crm/[id]/index.tsx:480:13 - error TS1005: ')' expected.

480             {/*Tabs row — tabs on left, Add button on right*/}
                ~

src/routes/dashboard/crm/[id]/index.tsx:481:13 - error TS2657: JSX expressions must have one parent element.

481             <div class="tabs-row">
                ~~~~~~~~~~~~~~~~~~~~~~
482               <div class="tabs">
    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
...
492                 </button>
    ~~~~~~~~~~~~~~~~~~~~~~~~~
493                 <button class={\`tab-btn \${activeTab.value === 'notes' ? 'active' : ''}\`} onClick$={() => activeTab.value = 'notes'}>
    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

src/routes/dashboard/crm/[id]/index.tsx:483:32 - error TS1127: Invalid character.

483                 <button class={\`tab-btn \${activeTab.value === 'timeline' ? 'active' : ''}\`} onClick$={() => activeTab.value = 'timeline'}>

src/routes/dashboard/crm/[id]/index.tsx:483:94 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

483                 <button class={\`tab-btn \${activeTab.value === 'timeline' ? 'active' : ''}\`} onClick$={() => activeTab.value = 'timeline'}>
                                                                                                 ~

src/routes/dashboard/crm/[id]/index.tsx:483:141 - error TS1382: Unexpected token. Did you mean `{'>'}` or `&gt;`?

483                 <button class={\`tab-btn \${activeTab.value === 'timeline' ? 'active' : ''}\`} onClick$={() => activeTab.value = 'timeline'}>
                                                                                                                                                ~

src/routes/dashboard/crm/[id]/index.tsx:487:19 - error TS17002: Expected corresponding JSX closing tag for 'div'.

487                 </button>
                      ~~~~~~

src/routes/dashboard/crm/[id]/index.tsx:488:32 - error TS1127: Invalid character.

488                 <button class={\`tab-btn \${activeTab.value === 'deals' ? 'active' : ''}\`} onClick$={() => activeTab.value = 'deals'}>

src/routes/dashboard/crm/[id]/index.tsx:488:91 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

488                 <button class={\`tab-btn \${activeTab.value === 'deals' ? 'active' : ''}\`} onClick$={() => activeTab.value = 'deals'}>
                                                                                              ~

src/routes/dashboard/crm/[id]/index.tsx:488:135 - error TS1382: Unexpected token. Did you mean `{'>'}` or `&gt;`?

488                 <button class={\`tab-btn \${activeTab.value === 'deals' ? 'active' : ''}\`} onClick$={() => activeTab.value = 'deals'}>
                                                                                                                                          ~

src/routes/dashboard/crm/[id]/index.tsx:492:19 - error TS17002: Expected corresponding JSX closing tag for 'div'.

492                 </button>
                      ~~~~~~

src/routes/dashboard/crm/[id]/index.tsx:493:32 - error TS1127: Invalid character.

493                 <button class={\`tab-btn \${activeTab.value === 'notes' ? 'active' : ''}\`} onClick$={() => activeTab.value = 'notes'}>

src/routes/dashboard/crm/[id]/index.tsx:493:33 - error TS1003: Identifier expected.

493                 <button class={\`tab-btn \${activeTab.value === 'notes' ? 'active' : ''}\`} onClick$={() => activeTab.value = 'notes'}>
                                    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
494                   <span style="display: flex; align-items: center; gap: 0.375rem;">
    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
...
645 };
    ~~
646

src/routes/dashboard/crm/[id]/index.tsx:493:33 - error TS1005: ';' expected.

493                 <button class={\`tab-btn \${activeTab.value === 'notes' ? 'active' : ''}\`} onClick$={() => activeTab.value = 'notes'}>
                                    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
494                   <span style="display: flex; align-items: center; gap: 0.375rem;">
    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
...
645 };
    ~~
646

src/routes/dashboard/crm/[id]/index.tsx:646:1 - error TS1005: '}' expected.

646

  src/routes/dashboard/crm/[id]/index.tsx:315:33
    315 export default component$(() => {
                                        ~
    The parser expected to find a '}' to match the '{' token here.

src/routes/dashboard/crm/[id]/index.tsx:646:1 - error TS1160: Unterminated template literal.

646

src/routes/dashboard/crm/analytics/index.tsx:166:29 - error TS1127: Invalid character.

166                 <div style={\`height: 100%; width: \${pct}%; background: \${color}; border-radius: 0.25rem;\`} />

src/routes/dashboard/crm/analytics/index.tsx:166:110 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

166                 <div style={\`height: 100%; width: \${pct}%; background: \${color}; border-radius: 0.25rem;\`} />
                                                                                                                 ~

src/routes/dashboard/crm/analytics/index.tsx:166:113 - error TS1382: Unexpected token. Did you mean `{'>'}` or `&gt;`?

166                 <div style={\`height: 100%; width: \${pct}%; background: \${color}; border-radius: 0.25rem;\`} />
                                                                                                                    ~

src/routes/dashboard/crm/analytics/index.tsx:309:35 - error TS1127: Invalid character.

309     { label: 'Reply Rate', value: \`\${a.reply_rate_pct || 0}%\`, icon: LuPercent, iconColor: 'var(--accent)' },

src/routes/dashboard/crm/analytics/index.tsx:309:36 - error TS1136: Property assignment expected.

309     { label: 'Reply Rate', value: \`\${a.reply_rate_pct || 0}%\`, icon: LuPercent, iconColor: 'var(--accent)' },
                                       ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
310     { label: 'Won Value', value: formatCurrency(a.won_deal_value_cents || 0), icon: LuDollarSign, iconColor: 'var(--accent)' },
    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
...
492 };
    ~~
493

src/routes/dashboard/crm/analytics/index.tsx:493:1 - error TS1160: Unterminated template literal.

493

src/routes/dashboard/crm/deals/index.tsx:232:40 - error TS1127: Invalid character.

232                             {contact ? \`\${contact.first_name} \${contact.last_name || ''}\` : 'Unknown Contact'}

src/routes/dashboard/crm/deals/index.tsx:232:114 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

232                             {contact ? \`\${contact.first_name} \${contact.last_name || ''}\` : 'Unknown Contact'}
                                                                                                                     ~

src/routes/dashboard/crm/tasks/index.tsx:209:11 - error TS2657: JSX expressions must have one parent element.

209           <div class="task-list">
              ~~~~~~~~~~~~~~~~~~~~~~~
210             {filteredTasks.length === 0 ? (
    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
...
241                       {t.due_at ? new Date((t.due_at as number) * 1000).toLocaleDateString() : 'No due date'}
    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
242                     </div>
    ~~~~~~~~~~~~~~~~~~~~~~~~~~

src/routes/dashboard/crm/tasks/index.tsx:219:19 - error TS2657: JSX expressions must have one parent element.

219                   <div class="task-row" key={t.id}>
                      ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
220                     <input
    ~~~~~~~~~~~~~~~~~~~~~~~~~~
...
228                     </div>
    ~~~~~~~~~~~~~~~~~~~~~~~~~~
229                     <div class={\`task-title \${isDone ? 'task-done' : ''}\`}>
    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

src/routes/dashboard/crm/tasks/index.tsx:226:33 - error TS1127: Invalid character.

226                     <div class={\`priority-badge priority-\${t.priority || 'medium'}\`}>

src/routes/dashboard/crm/tasks/index.tsx:226:87 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

226                     <div class={\`priority-badge priority-\${t.priority || 'medium'}\`}>
                                                                                          ~

src/routes/dashboard/crm/tasks/index.tsx:226:88 - error TS1382: Unexpected token. Did you mean `{'>'}` or `&gt;`?

226                     <div class={\`priority-badge priority-\${t.priority || 'medium'}\`}>
                                                                                           ~

src/routes/dashboard/crm/tasks/index.tsx:229:33 - error TS1127: Invalid character.

229                     <div class={\`task-title \${isDone ? 'task-done' : ''}\`}>

src/routes/dashboard/crm/tasks/index.tsx:229:33 - error TS1005: ')' expected.

229                     <div class={\`task-title \${isDone ? 'task-done' : ''}\`}>
                                    ~

src/routes/dashboard/crm/tasks/index.tsx:229:77 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

229                     <div class={\`task-title \${isDone ? 'task-done' : ''}\`}>
                                                                                ~

src/routes/dashboard/crm/tasks/index.tsx:229:78 - error TS1382: Unexpected token. Did you mean `{'>'}` or `&gt;`?

229                     <div class={\`task-title \${isDone ? 'task-done' : ''}\`}>
                                                                                 ~

src/routes/dashboard/crm/tasks/index.tsx:238:34 - error TS1127: Invalid character.

238                       {contact ? \`\${contact.first_name} \${contact.last_name || ''}\` : ''}

src/routes/dashboard/crm/tasks/index.tsx:238:93 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

238                       {contact ? \`\${contact.first_name} \${contact.last_name || ''}\` : ''}
                                                                                                ~

src/routes/dashboard/crm/tasks/index.tsx:243:19 - error TS1005: ')' expected.

243                   </div>
                      ~~

src/routes/dashboard/crm/tasks/index.tsx:245:15 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

245               })
                  ~

src/routes/dashboard/crm/tasks/index.tsx:246:14 - error TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?

246             )}
                 ~

src/routes/dashboard/crm/tasks/index.tsx:249:7 - error TS1005: ',' expected.

249       </div>
          ~~

src/routes/dashboard/crm/tasks/index.tsx:255:5 - error TS1005: ',' expected.

255     </div>
        ~~

src/routes/dashboard/crm/tasks/index.tsx:256:3 - error TS1109: Expression expected.

256   );
      ~

src/routes/dashboard/crm/tasks/index.tsx:257:1 - error TS1128: Declaration or statement expected.

257 });
    ~

src/routes/dashboard/crm/tasks/index.tsx:257:2 - error TS1128: Declaration or statement expected.

257 });
     ~

Found 85 errors in 8 files.

Errors  Files
    10  src/components/crm/InboxCompose.tsx:45
     3  src/components/crm/InboxMessageBubble.tsx:35
     2  src/components/crm/InboxSidebar.tsx:70
     9  src/components/crm/InboxThread.tsx:97
    34  src/routes/dashboard/crm/[id]/index.tsx:407
     6  src/routes/dashboard/crm/analytics/index.tsx:166
     2  src/routes/dashboard/crm/deals/index.tsx:232
    19  src/routes/dashboard/crm/tasks/index.tsx:209

/Users/2.o/businesskit/node_modules/@builder.io/qwik/dist/cli.cjs:11944
      throw new Error(`Type check failed: ${out}`);
            ^

Error: Type check failed:
    at /Users/2.o/businesskit/node_modules/@builder.io/qwik/dist/cli.cjs:11944:13

Node.js v22.22.3
       Error beforeBuildCommand `npm run build` failed with exit code 1
