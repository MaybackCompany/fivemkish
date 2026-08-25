import Image from 'next/image'

interface AiLogo {
    name: string
    src: string
    className?: string
}

const AI_LOGOS: readonly AiLogo[] = [
    { name: 'Codex', src: '/logos/tools/chatgpt.webp' },
    { name: 'Claude', src: '/logos/tools/claude.webp' },
    { name: 'DeepSeek', src: '/logos/tools/deepseek.svg' },
    { name: 'Hermes AI', src: '/logos/tools/nous-hermes.png' },
    { name: 'Qwen', src: '/logos/tools/qwen.jpg', className: 'scale-125' },
    { name: 'GitHub', src: '/logos/tools/github.svg', className: 'dark:invert' },
]

export const Models2Illustration = ({ label }: { label: string }) => {
    return (
        <div aria-hidden className="relative px-4 py-2">
            <div className="bg-primary/20 absolute inset-x-1/4 top-1/2 h-16 -translate-y-1/2 rounded-full blur-3xl" />
            <div className="relative grid grid-cols-3 gap-2">
                {AI_LOGOS.map((logo) => (
                    <div
                        key={logo.name}
                        className="bg-background/80 ring-border-illustration shadow-black/6.5 flex min-w-0 flex-col items-center gap-1 rounded-lg px-1 py-1 shadow-sm ring-1 backdrop-blur-sm"
                    >
                        <span className="bg-card ring-border-illustration grid size-5 place-items-center overflow-hidden rounded-md ring-1">
                            <Image
                                src={logo.src}
                                alt=""
                                width={32}
                                height={32}
                                className={`size-4 object-contain ${logo.className ?? ''}`}
                            />
                        </span>
                        <span className="text-foreground/70 w-full truncate text-center text-[9px] font-medium">{logo.name}</span>
                    </div>
                ))}
            </div>
            <div className="text-foreground/65 relative mt-1 text-center text-[10px] font-medium">{label}</div>
        </div>
    )
}

export default Models2Illustration
