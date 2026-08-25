'use client'
import Image from 'next/image'
import CodeBlock, { highlight } from "@/components/code-block"
import { IconBrandCss3, IconBrandJavascript, IconBrandReact } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import type { JSX } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { BundledLanguage } from 'shiki/bundle/web'

type CodeBlockType = 'lua' | 'javascript' | 'react' | 'css'

const codeOrder: CodeBlockType[] = ['lua', 'javascript', 'react', 'css']

const langMap: Record<CodeBlockType, BundledLanguage> = {
    lua: 'javascript',
    javascript: 'javascript',
    react: 'tsx',
    css: 'css',
}

const codes: Record<CodeBlockType, string> = {
    lua: `RegisterNetEvent('inventory:open', function(stashId)\n    if type(stashId) ~= 'string' then return end\n\n    TriggerServerEvent('inventory:request', stashId)\nend)\n\nRegisterNetEvent('inventory:sync', function(items)\n    SendNUIMessage({\n        action = 'inventory:update',\n        items = items\n    })\n\n    SetNuiFocus(true, true)\nend)`,
    javascript: `onNet('inventory:sync', (items) => {\n  SendNuiMessage(JSON.stringify({\n    action: 'inventory:update',\n    items,\n  }))\n\n  SetNuiFocus(true, true)\n})\n\nRegisterNuiCallbackType('inventory:close')\non('__cfx_nui:inventory:close', (_, cb) => {\n  SetNuiFocus(false, false)\n  cb({ ok: true })\n})`,
    react: `import { useEffect, useState } from 'react'\n\nexport function InventoryPanel() {\n  const [items, setItems] = useState([])\n\n  useEffect(() => {\n    const handleMessage = ({ data }) => {\n      if (data.action === 'inventory:update') {\n        setItems(data.items)\n      }\n    }\n\n    window.addEventListener('message', handleMessage)\n    return () => window.removeEventListener('message', handleMessage)\n  }, [])\n\n  return <InventoryGrid items={items} />\n}`,
    css: `.inventory-panel {\n  width: min(72rem, calc(100vw - 3rem));\n  padding: 1.5rem;\n  border: 1px solid rgba(255, 255, 255, 0.12);\n  border-radius: 1rem;\n  background: rgba(12, 10, 9, 0.88);\n  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.35);\n  backdrop-filter: blur(18px);\n}\n\n.inventory-grid {\n  display: grid;\n  grid-template-columns: repeat(6, minmax(0, 1fr));\n  gap: 0.75rem;\n}`,
}

export default function CodeBlockIllustration() {
    const shouldReduceMotion = useReducedMotion()
    const [code, setCode] = useState<CodeBlockType>('lua')
    const [highlightedCodes, setHighlightedCodes] = useState<Partial<Record<CodeBlockType, JSX.Element>>>({})
    const activeCode = codes[code]
    const codeBlockConfigs = [
        {
            name: 'Lua',
            filename: 'inventory.lua',
            value: 'lua' as CodeBlockType,
            icon: <Image src="/logos/tools/lua.svg" alt="" width={14} height={14} className="m-auto size-3.5 object-contain brightness-0 invert" />,
        },
        { name: 'JavaScript', filename: 'client.js', value: 'javascript' as CodeBlockType, icon: <IconBrandJavascript aria-hidden className="size-3.5 stroke-[1.8] text-[#e5c07b]" /> },
        { name: 'TypeScript React', filename: 'InventoryPanel.tsx', value: 'react' as CodeBlockType, icon: <IconBrandReact aria-hidden className="size-3.5 stroke-[1.8] text-[#61dafb]" /> },
        { name: 'CSS', filename: 'inventory.css', value: 'css' as CodeBlockType, icon: <IconBrandCss3 aria-hidden className="size-3.5 stroke-[1.8] text-[#42a5f5]" /> },
    ]

    useEffect(() => {
        let isMounted = true

        Promise.all(codeOrder.map(async (language) => [language, await highlight(codes[language], langMap[language])] as const)).then((entries) => {
            if (isMounted) setHighlightedCodes(Object.fromEntries(entries))
        })

        return () => {
            isMounted = false
        }
    }, [])

    const currentLang = langMap[code]
    const activeConfig = codeBlockConfigs.find((config) => config.value === code)

    return (
        <div className="relative z-10 overflow-hidden rounded-xl border border-[#303030] bg-[#181818] text-[#cccccc] shadow-2xl shadow-black/30 ring-1 ring-white/5">
            <div className="flex h-9 items-center border-b border-[#2b2b2b] bg-[#181818] px-3">
                <div className="flex gap-1.5" aria-hidden>
                    <div className="size-2.5 rounded-full bg-[#ff5f57]" />
                    <div className="size-2.5 rounded-full bg-[#febc2e]" />
                    <div className="size-2.5 rounded-full bg-[#28c840]" />
                </div>
                <span className="pointer-events-none absolute inset-x-16 truncate text-center font-mono text-[10px] text-[#8c8c8c]">inventory-workspace — FiveMCoach</span>
            </div>
            <div className="no-scrollbar flex overflow-x-auto border-b border-[#2b2b2b] bg-[#181818]" role="tablist" aria-label="Code examples">
                    {codeBlockConfigs.map(({ name, filename, value, icon }) => (
                        <button
                            key={name}
                            onClick={() => setCode(value)}
                            role="tab"
                            aria-selected={code === value}
                            data-state={code === value ? 'active' : ''}
                            className="relative flex h-9 shrink-0 items-center gap-1.5 border-r border-[#2b2b2b] px-3 font-mono text-[11px] text-[#969696] transition-colors hover:bg-[#202020] hover:text-[#d4d4d4] data-[state=active]:bg-[#1e1e1e] data-[state=active]:text-white data-[state=active]:before:absolute data-[state=active]:before:inset-x-0 data-[state=active]:before:top-0 data-[state=active]:before:h-0.5 data-[state=active]:before:bg-[#3ea6ff]">
                            {icon}
                            <span className="text-nowrap">{filename}</span>
                        </button>
                    ))}
            </div>
            <div className="border-b border-[#2b2b2b] bg-[#1e1e1e] px-4 py-1.5 font-mono text-[10px] text-[#858585]">
                src <span className="px-1 text-[#555]">›</span> client <span className="px-1 text-[#555]">›</span> <span className="text-[#b7b7b7]">{activeConfig?.filename}</span>
            </div>
            <div className="relative h-72 bg-[#1e1e1e]">
                <AnimatePresence initial={false} mode="wait">
                    <motion.div
                        key={code}
                        initial={shouldReduceMotion ? false : { opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: shouldReduceMotion ? 0 : 0.14, ease: 'easeOut' }}>
                        <CodeBlock
                            code={activeCode}
                            lang={currentLang}
                            preHighlighted={highlightedCodes[code]}
                            maxHeight={288}
                            lineNumbers
                            className="[&_pre]:h-72 [&_pre]:overflow-auto [&_pre]:rounded-none [&_pre]:border-none [&_pre]:bg-[#1e1e1e]! [&_pre]:px-3 [&_pre]:py-3 [&_code]:text-[13px]/[1.6] [&_span]:text-[var(--shiki-dark)]!"
                        />
                    </motion.div>
                </AnimatePresence>
            </div>
            <div className="flex h-6 items-center justify-between bg-[#007acc] px-2.5 font-mono text-[10px] text-white">
                <span>main*</span>
                <span className="flex items-center gap-3"><span>UTF-8</span><span>Spaces: 2</span><span>{activeConfig?.name}</span></span>
            </div>
        </div>
    )
}
