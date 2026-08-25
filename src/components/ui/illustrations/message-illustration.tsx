import Image from 'next/image'

export const MessageIllustration = ({ author, message, avatar }: { author: string; message: string; avatar: string }) => (
    <div aria-hidden>
        <div className="flex items-center gap-2">
            <div className="before:border-foreground/10 relative size-5 before:absolute before:inset-0 before:rounded-full before:border">
                <Image
                    src={avatar}
                    className="size-full rounded-full object-cover"
                    alt=""
                    loading="lazy"
                    width={460}
                    height={460}
                />
            </div>
            <span className="text-xs font-medium">
                {author}
            </span>
        </div>

        <div className="bg-illustration ring-border-illustration shadow-black/6.5 mt-2 w-fit rounded-2xl rounded-tl p-3 text-sm shadow ring-1">
            {message}
        </div>
    </div>
)
