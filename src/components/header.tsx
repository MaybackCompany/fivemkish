'use client'
import Link from 'next/link'
import { useLocale } from 'next-intl'
import { usePathname } from 'next/navigation'
import { Logo } from '@/components/logo'
import { FiveMCoachLogo } from '@/components/brand/FiveMCoachLogo'
import { buttonVariants } from '@/components/ui/button'
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler'
import React from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react'
import { NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuTrigger, navigationMenuTriggerStyle } from '@/components/ui/navigation-menu'
import {
    Activity,
    BookOpen,
    Box,
    BriefcaseBusiness,
    Building2,
    Code2,
    Cpu,
    Gem,
    Gamepad2,
    Headset,
    Handshake,
    Menu,
    MessageSquareQuote,
    Notebook,
    Shield,
    Share2,
    ShoppingBag,
    Sparkles,
    SquareActivity,
    Users,
    X,
} from '@/components/icons'
import { useMedia } from '@/hooks/use-media'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { cn } from '@/lib/utils'
import { localizedPath } from '@/lib/member-navigation'
import { useTheme } from '@/providers/ThemeProvider'
import { useUser } from '@/providers/UserProvider'
import { LocaleSwitcher } from '@/components/i18n/LocaleSwitcher'
import { PUBLIC_NAVIGATION, type PublicNavigationIcon } from '@/lib/marketing-navigation'

interface FeatureLink {
    href: string
    name: string
    description?: string
    icon: React.ReactElement
}

type HeaderStyle = React.CSSProperties & Record<`--${string}`, string>

function headerTheme(resolved: 'light' | 'dark'): HeaderStyle {
    return {
        '--background': 'var(--fcm-nav-surface)',
        '--foreground': 'var(--fcm-ink)',
        '--card': 'var(--fcm-nav-surface)',
        '--card-foreground': 'var(--fcm-ink)',
        '--popover': 'var(--fcm-nav-surface)',
        '--popover-foreground': 'var(--fcm-ink)',
        '--muted': 'var(--fcm-nav-muted)',
        '--muted-foreground': 'var(--fcm-muted)',
        '--border': 'var(--fcm-nav-border)',
        '--input': 'var(--fcm-nav-border)',
        '--primary': 'var(--fcm-accent)',
        '--primary-foreground': 'var(--fcm-action-ink)',
        '--ring': 'var(--fcm-accent)',
        '--accent': 'var(--fcm-accent)',
        '--accent-foreground': 'var(--fcm-action-ink)',
        '--color-background': 'var(--fcm-nav-surface)',
        '--color-foreground': 'var(--fcm-ink)',
        '--color-card': 'var(--fcm-nav-surface)',
        '--color-card-foreground': 'var(--fcm-ink)',
        '--color-popover': 'var(--fcm-nav-surface)',
        '--color-popover-foreground': 'var(--fcm-ink)',
        '--color-muted': 'var(--fcm-nav-muted)',
        '--color-muted-foreground': 'var(--fcm-muted)',
        '--color-border': 'var(--fcm-nav-border)',
        '--color-input': 'var(--fcm-nav-border)',
        '--color-primary': 'var(--fcm-accent)',
        '--color-primary-foreground': 'var(--fcm-action-ink)',
        '--color-ring': 'var(--fcm-accent)',
        '--color-accent': 'var(--fcm-accent)',
        '--color-accent-foreground': 'var(--fcm-action-ink)',
        color: 'var(--fcm-ink)',
        colorScheme: resolved,
    }
}

function isActiveDestination(pathname: string, destination: string, locale: string): boolean {
    const target = localizedPath(locale, destination).split(/[?#]/)[0]
    if (target === localizedPath(locale, '/')) return pathname === target
    return pathname === target || pathname.startsWith(`${target}/`)
}

function HeaderThemeToggle() {
    const { resolved, setPreference } = useTheme()
    const [mounted, setMounted] = React.useState(false)
    const [reducedMotion, setReducedMotion] = React.useState(false)

    React.useEffect(() => {
        setMounted(true)
        const query = window.matchMedia('(prefers-reduced-motion: reduce)')
        const update = () => setReducedMotion(query.matches)
        update()
        query.addEventListener('change', update)
        return () => query.removeEventListener('change', update)
    }, [])

    const visibleTheme = mounted ? resolved : 'light'
    const label = visibleTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'

    return (
        <AnimatedThemeToggler
            theme={visibleTheme}
            onThemeChange={(nextTheme) => {
                document.documentElement.dataset.theme = nextTheme
                document.documentElement.style.colorScheme = nextTheme
                setPreference(nextTheme)
            }}
            duration={reducedMotion ? 0 : 360}
            variant="circle"
            aria-label={label}
            title={label}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
    )
}

const ICONS: Record<PublicNavigationIcon, React.ReactElement> = {
    ai: <Sparkles aria-hidden="true" className="stroke-foreground fill-green-500/15" />,
    school: <SquareActivity aria-hidden="true" className="stroke-foreground fill-indigo-500/15" />,
    launch: <Shield aria-hidden="true" className="stroke-foreground fill-blue-500/15" />,
    affiliates: <ShoppingBag aria-hidden="true" className="stroke-foreground fill-emerald-500/25" />,
    contact: <Headset aria-hidden="true" className="stroke-foreground fill-pink-500/15" />,
    stories: <MessageSquareQuote aria-hidden="true" className="stroke-foreground fill-cyan-500/15" />,
    product: <Sparkles aria-hidden="true" className="stroke-foreground fill-green-500/15" />,
    solutions: <Gem aria-hidden="true" className="stroke-foreground fill-violet-500/15" />,
    'server-owner': <Gamepad2 aria-hidden="true" className="stroke-foreground fill-emerald-500/15" />,
    developer: <Code2 aria-hidden="true" className="stroke-foreground fill-blue-500/15" />,
    tebex: <Box aria-hidden="true" className="stroke-foreground fill-cyan-500/15" />,
    'existing-server': <Activity aria-hidden="true" className="stroke-foreground fill-amber-500/15" />,
    services: <Headset aria-hidden="true" className="stroke-foreground fill-pink-500/15" />,
    about: <Building2 aria-hidden="true" className="stroke-foreground" />,
    authors: <Users aria-hidden="true" className="stroke-foreground" />,
    partners: <Handshake aria-hidden="true" className="stroke-foreground" />,
    careers: <BriefcaseBusiness aria-hidden="true" className="stroke-foreground" />,
    socials: <Share2 aria-hidden="true" className="stroke-foreground" />,
    plans: <BookOpen aria-hidden="true" className="stroke-foreground fill-purple-500/15" />,
    membership: <Notebook aria-hidden="true" className="stroke-foreground fill-blue-500/15" />,
    vip: <Sparkles aria-hidden="true" className="stroke-foreground fill-fuchsia-500/15" />,
    enterprise: <Cpu aria-hidden="true" className="stroke-foreground fill-indigo-500/15" />,
}

function linksFor(label: 'Product' | 'Solutions' | 'Plans' | 'Company'): FeatureLink[] {
    const group = PUBLIC_NAVIGATION.find((item) => item.label === label)
    return (group?.links ?? []).map((link) => ({
        href: link.href,
        name: link.label,
        description: link.description,
        icon: ICONS[link.icon],
    }))
}

const features = linksFor('Product')
const useCases = linksFor('Solutions')

const planLinks = linksFor('Plans')
const companyLinks = linksFor('Company')

export default function HeaderOne() {
    const locale = useLocale()
    const pathname = usePathname()
    const { resolved } = useTheme()
    const { user } = useUser()
    const [mounted, setMounted] = React.useState(false)
    const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false)
    const [isScrolled, setIsScrolled] = React.useState(false)
    const mobileMenuButtonRef = React.useRef<HTMLButtonElement>(null)
    const isLarge = useMedia('(min-width: 64rem)')
    const isSignedIn = Boolean(user?.user)
    const accountHref = localizedPath(locale, isSignedIn ? '/account' : '/sign-in')
    const primaryHref = localizedPath(locale, isSignedIn ? '/dashboard' : '/plans')
    const accountLabel = isSignedIn ? 'Account' : 'Login'
    const primaryLabel = isSignedIn ? 'Dashboard' : 'Get Started'

    const { scrollY } = useScroll()

    useMotionValueEvent(scrollY, 'change', (latest) => {
        setIsScrolled(latest > 50)
    })

    React.useEffect(() => {
        setMounted(true)
    }, [])

    const closeMobileMenu = React.useCallback((restoreFocus = false) => {
        setIsMobileMenuOpen(false)
        if (restoreFocus) {
            window.requestAnimationFrame(() => mobileMenuButtonRef.current?.focus())
        }
    }, [])

    React.useEffect(() => {
        if (!isMobileMenuOpen) return

        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'

        const focusableSelector = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        const header = mobileMenuButtonRef.current?.closest('header')

        window.requestAnimationFrame(() => {
            const firstMenuControl = document.querySelector<HTMLElement>('#public-mobile-navigation button, #public-mobile-navigation a[href]')
            firstMenuControl?.focus()
        })

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault()
                closeMobileMenu(true)
                return
            }
            if (event.key !== 'Tab' || !header) return

            const controls = Array.from(header.querySelectorAll<HTMLElement>(focusableSelector)).filter((control) => control.getClientRects().length > 0)
            if (controls.length === 0) return
            const first = controls[0]
            const last = controls[controls.length - 1]
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault()
                last.focus()
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault()
                first.focus()
            }
        }

        const handlePointerDown = (event: PointerEvent) => {
            const target = event.target
            if (!(target instanceof Node)) return
            if (mobileMenuButtonRef.current?.contains(target)) return
            if (document.getElementById('public-mobile-navigation')?.contains(target)) return
            if (document.getElementById('public-mobile-actions')?.contains(target)) return
            closeMobileMenu(true)
        }

        document.addEventListener('keydown', handleKeyDown)
        document.addEventListener('pointerdown', handlePointerDown)
        return () => {
            document.removeEventListener('keydown', handleKeyDown)
            document.removeEventListener('pointerdown', handlePointerDown)
            document.body.style.overflow = previousOverflow
        }
    }, [closeMobileMenu, isMobileMenuOpen])

    React.useEffect(() => {
        if (isLarge && isMobileMenuOpen) closeMobileMenu()
    }, [closeMobileMenu, isLarge, isMobileMenuOpen])

    return (
        <header
            role="banner"
            className="absolute inset-x-0 top-0 z-50"
            data-state={isMobileMenuOpen ? 'active' : 'inactive'}
            {...(isScrolled && { 'data-scrolled': true })}>
            <div
                style={headerTheme(mounted ? resolved : 'light')}
                className={cn(
                    'relative',
                    'not-in-data-scrolled:has-data-[state=open]:[--viewport-translate:-4rem]',
                    'max-lg:fixed max-lg:inset-x-0 max-lg:top-0 max-lg:z-50 max-lg:h-16 max-lg:overflow-hidden max-lg:in-data-scrolled:border-b max-lg:in-data-scrolled:border-foreground/5 max-lg:in-data-scrolled:bg-card/50 max-lg:in-data-scrolled:backdrop-blur',
                    'max-lg:in-data-[state=active]:h-screen max-lg:in-data-[state=active]:bg-card/50 max-lg:in-data-[state=active]:backdrop-blur'
                )}>
                <div className="mx-auto max-w-6xl px-6">
                    <div className="relative flex flex-wrap items-center justify-between py-1.5 lg:py-5 max-lg:not-in-data-[state=active]:h-16">
                        <div className="flex items-center justify-between gap-8 max-lg:h-14 max-lg:w-full max-lg:in-data-[state=active]:border-b max-lg:in-data-[state=active]:border-foreground/5">
                            <Link href={localizedPath(locale, '/')} aria-label="home" className="flex items-center">
                                <Logo className="h-9" />
                            </Link>
                            <button
                                ref={mobileMenuButtonRef}
                                type="button"
                                onClick={() => {
                                    if (isMobileMenuOpen) closeMobileMenu(true)
                                    else setIsMobileMenuOpen(true)
                                }}
                                aria-expanded={isMobileMenuOpen}
                                aria-controls="public-mobile-navigation"
                                aria-label={isMobileMenuOpen ? 'Close Menu' : 'Open Menu'}
                                className="relative z-20 -mr-3 flex size-11 cursor-pointer items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 lg:hidden">
                                <Menu className="m-auto size-5 duration-200 in-data-[state=active]:scale-0 in-data-[state=active]:rotate-180 in-data-[state=active]:opacity-0" />
                                <X className="absolute inset-0 m-auto size-5 -rotate-180 scale-0 opacity-0 duration-200 in-data-[state=active]:scale-100 in-data-[state=active]:rotate-0 in-data-[state=active]:opacity-100" />
                            </button>
                        </div>

                        <motion.div
                            className="fixed left-1/2 top-5 z-50 w-fit max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl bg-popover/90 py-1.5 pl-1.5 shadow-md ring-1 ring-border shadow-black/10 backdrop-blur-xl max-lg:hidden">
                                <div className="flex items-center">
                                    <AnimatePresence initial={false}>
                                        {isScrolled && (
                                            <motion.div
                                                key="brand"
                                                initial={{ opacity: 0, width: 0 }}
                                                animate={{ opacity: 1, width: '3rem' }}
                                                exit={{ opacity: 0, width: 0 }}
                                                transition={{ duration: 0.2 }}
                                                className="relative before:absolute before:inset-y-1 before:right-2 before:w-px before:rounded before:bg-foreground/10">
                                                <Link href={localizedPath(locale, '/')} aria-label="home" className="flex size-7 rounded-md hover:bg-foreground/5">
                                                    <FiveMCoachLogo className="m-auto h-5" variant="mark" />
                                                </Link>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                    <div className="pr-1.5"><NavMenu locale={locale} pathname={pathname} /></div>
                                    <AnimatePresence initial={false}>
                                        {isScrolled && (
                                            <motion.div
                                                key="sign-in"
                                                initial={{ opacity: 0, width: 0 }}
                                                animate={{ opacity: 1, width: 'auto' }}
                                                exit={{ opacity: 0, width: 0 }}
                                                transition={{ duration: 0.2 }}
                                                className="-my-1 overflow-hidden py-1 pr-0.5">
                                                <Link href={primaryHref} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'ml-2.5 mr-1 h-7 rounded-full px-3')}><span>{primaryLabel}</span></Link>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                        </motion.div>

                        {!isLarge && isMobileMenuOpen && <MobileMenu closeMenu={() => closeMobileMenu()} locale={locale} pathname={pathname} />}

                        <div id="public-mobile-actions" className="mb-6 hidden w-full flex-wrap items-center justify-end space-y-8 in-data-[state=active]:flex max-lg:in-data-[state=active]:mt-6 md:flex-nowrap lg:m-0 lg:flex lg:w-fit lg:gap-3 lg:space-y-0 lg:border-transparent lg:bg-transparent lg:p-0 lg:shadow-none">
                            <div className="flex w-full flex-col space-y-3 sm:flex-row sm:items-center sm:gap-3 sm:space-y-0 md:w-fit">
                                <div className="hidden items-center gap-1 lg:flex">
                                    <LocaleSwitcher />
                                    <HeaderThemeToggle />
                                </div>
                                <Link href={accountHref} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'fcm-nav-secondary-action h-8 rounded-full border-border bg-background/90 px-4 transition-[background-color,border-color,color,box-shadow,transform] hover:-translate-y-0.5 hover:border-primary/55 hover:bg-primary/10')}><span>{accountLabel}</span></Link>
                                <Link href={primaryHref} className={cn(buttonVariants({ variant: 'default', size: 'sm' }), 'fcm-nav-primary-action cta-chromatic h-8 rounded-full border border-primary/75 bg-primary px-4 text-primary-foreground transition-[background-color,border-color,box-shadow,transform] hover:-translate-y-0.5 hover:bg-primary/90')}><span>{primaryLabel}</span></Link>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </header>
    )
}

const MobileMenu = ({ closeMenu, locale, pathname }: { closeMenu: () => void; locale: string; pathname: string }) => {
    return (
        <nav
            id="public-mobile-navigation"
            role="navigation"
            aria-label="Mobile navigation"
            className="w-full">
            <div className="-mx-4 mb-0.5 flex items-center justify-between border-b px-4 py-2">
                <span className="text-sm font-medium text-muted-foreground">Appearance</span>
                <div className="flex items-center gap-1">
                    <LocaleSwitcher />
                    <HeaderThemeToggle />
                </div>
            </div>
            <Accordion className="**:hover:no-underline -mx-4 mt-0.5 space-y-0.5">
                {PUBLIC_NAVIGATION.map((group) => {
                    if (group.links.length > 0) {
                        return (
                            <AccordionItem
                                key={group.label}
                                value={group.label}
                                className="group relative border-b-0 before:pointer-events-none before:absolute before:inset-x-4 before:bottom-0 before:border-b">
                                <AccordionTrigger className="**:font-normal! data-[state=open]:bg-foreground/5 flex items-center justify-between px-4 py-3 text-lg">{group.label}</AccordionTrigger>
                                <AccordionContent className="pb-5">
                                    <ul>
                                        {group.links.map((feature) => (
                                            <li key={feature.href}>
                                                <Link
                                                    href={localizedPath(locale, feature.href)}
                                                    onClick={closeMenu}
                                                    aria-current={isActiveDestination(pathname, feature.href, locale) ? 'page' : undefined}
                                                    className="grid grid-cols-[auto_1fr] items-center gap-2.5 px-4 py-2">
                                                    <div
                                                        aria-hidden
                                                        className="flex items-center justify-center *:size-4">
                                                        {ICONS[feature.icon]}
                                                    </div>
                                                    <div className="text-base">{feature.label}</div>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                </AccordionContent>
                            </AccordionItem>
                        )
                    }
                    return null
                })}
            </Accordion>
            {PUBLIC_NAVIGATION.map((group) => {
                if (group.href) {
                    return (
                        <Link
                            key={group.label}
                            href={localizedPath(locale, group.href)}
                            onClick={closeMenu}
                            aria-current={isActiveDestination(pathname, group.href, locale) ? 'page' : undefined}
                            className="group relative block border-0 border-b py-4 text-lg">
                            {group.label}
                        </Link>
                    )
                }
                return null
            })}
        </nav>
    )
}

const NavMenu = ({ locale, pathname }: { locale: string; pathname: string }) => {
    const [openValue, setOpenValue] = React.useState('')

    React.useEffect(() => {
        setOpenValue('')
    }, [pathname])

    React.useEffect(() => {
        const closeOnWheel = () => setOpenValue('')
        window.addEventListener('wheel', closeOnWheel, { passive: true })
        return () => {
            window.removeEventListener('wheel', closeOnWheel)
        }
    }, [])

    return (
        <NavigationMenu
            aria-label="Primary navigation"
            value={openValue}
            onValueChange={setOpenValue}
            delayDuration={0}
            skipDelayDuration={180}
            className="[--viewport-outer-px:1rem] **:data-[slot=navigation-menu-viewport]:translate-x-(--viewport-translate) **:data-[slot=navigation-menu-viewport]:transition-all **:data-[slot=navigation-menu-viewport]:min-w-lg **:data-[slot=navigation-menu-viewport]:max-w-2xl max-lg:hidden">
            <NavigationMenuList className="**:data-[slot=navigation-menu-trigger]:h-7 **:data-[slot=navigation-menu-trigger]:px-3 **:data-[slot=navigation-menu-trigger]:text-sm **:data-[slot=navigation-menu-trigger]:text-foreground/75 gap-0 gap-1">
                <NavigationMenuItem>
                    <NavigationMenuTrigger className="h-7 px-3 text-[14px] font-medium text-foreground/75" style={{ fontSize: '14px', fontWeight: 500 }}>Product</NavigationMenuTrigger>
                    <NavigationMenuContent className="w-full origin-top p-0">
                        <div className="w-full">
                            <div className="relative rounded-xl border border-foreground/5 bg-card p-px pt-2 shadow ring-1 ring-foreground/5">
                                <span className="text-muted-foreground ml-3 text-xs font-medium uppercase">Features</span>
                                <ul className="mt-1 grid grid-cols-2 !gap-1">
                                    {features.map((feature, index) => (
                                        <ListItem
                                            key={index}
                                            href={localizedPath(locale, feature.href)}
                                            title={feature.name}
                                            active={isActiveDestination(pathname, feature.href, locale)}
                                            description={feature.description}>
                                            {feature.icon}
                                        </ListItem>
                                    ))}
                                </ul>
                            </div>
                            <div className="-mt-2">
                                <NavigationMenuLink asChild className={navigationMenuTriggerStyle({ className: 'w-full items-start pb-5 pt-7' })}>
                                    <Link href={localizedPath(locale, '/blog')} className="text-primary">More guides</Link>
                                </NavigationMenuLink>
                            </div>
                        </div>
                    </NavigationMenuContent>
                </NavigationMenuItem>
                <NavigationMenuItem>
                    <NavigationMenuTrigger className="h-7 px-3 text-[14px] font-medium text-foreground/75" style={{ fontSize: '14px', fontWeight: 500 }}>Solutions</NavigationMenuTrigger>
                    <NavigationMenuContent className="w-full origin-top p-0">
                        <div className="w-full rounded-xl border border-foreground/5 bg-card p-px pt-2 shadow ring-1 ring-foreground/5">
                            <span className="text-muted-foreground ml-3 text-xs font-medium uppercase">Use Cases</span>
                            <ul className="mt-1 grid grid-cols-2 !gap-1">
                                {useCases.map((useCase, index) => (
                                    <ListItem
                                        key={index}
                                        href={localizedPath(locale, useCase.href)}
                                        title={useCase.name}
                                        active={isActiveDestination(pathname, useCase.href, locale)}
                                        description={useCase.description}>
                                        {useCase.icon}
                                    </ListItem>
                                ))}
                            </ul>
                        </div>
                    </NavigationMenuContent>
                </NavigationMenuItem>
                <NavigationMenuItem>
                    <NavigationMenuTrigger className="h-7 px-3 text-[14px] font-medium text-foreground/75" style={{ fontSize: '14px', fontWeight: 500 }}>Plans</NavigationMenuTrigger>
                    <NavigationMenuContent className="w-full origin-top p-0">
                        <div className="w-full rounded-xl border border-foreground/5 bg-card p-px pt-2 shadow ring-1 ring-foreground/5">
                            <span className="text-muted-foreground ml-3 text-xs font-medium uppercase">Choose your support</span>
                            <ul className="mt-1 grid grid-cols-2 !gap-1">
                                {planLinks.map((plan) => (
                                    <ListItem
                                        key={plan.href}
                                        href={localizedPath(locale, plan.href)}
                                        title={plan.name}
                                        active={isActiveDestination(pathname, plan.href, locale)}
                                        description={plan.description}>
                                        {plan.icon}
                                    </ListItem>
                                ))}
                            </ul>
                        </div>
                    </NavigationMenuContent>
                </NavigationMenuItem>
                <NavigationMenuItem>
                    <NavigationMenuTrigger className="h-7 px-3 text-[14px] font-medium text-foreground/75" style={{ fontSize: '14px', fontWeight: 500 }}>Company</NavigationMenuTrigger>
                    <NavigationMenuContent className="w-full origin-top p-0">
                        <div className="w-full rounded-xl border border-foreground/5 bg-card p-px pt-2 shadow ring-1 ring-foreground/5">
                            <span className="text-muted-foreground ml-3 text-xs font-medium uppercase">FiveMCoach</span>
                            <ul className="mt-1 grid grid-cols-2 !gap-1">
                                {companyLinks.map((companyLink) => (
                                    <ListItem
                                        key={companyLink.href}
                                        href={localizedPath(locale, companyLink.href)}
                                        title={companyLink.name}
                                        active={isActiveDestination(pathname, companyLink.href, locale)}
                                        description={companyLink.description}>
                                        {companyLink.icon}
                                    </ListItem>
                                ))}
                            </ul>
                        </div>
                    </NavigationMenuContent>
                </NavigationMenuItem>
                <NavigationMenuItem>
                    <NavigationMenuLink asChild active={isActiveDestination(pathname, '/blog', locale)} className={navigationMenuTriggerStyle({ className: 'h-7 px-3 text-[14px] font-medium text-foreground/75' })}><Link href={localizedPath(locale, '/blog')} aria-current={isActiveDestination(pathname, '/blog', locale) ? 'page' : undefined} style={{ fontSize: '14px', fontWeight: 500 }}>Blog</Link></NavigationMenuLink>
                </NavigationMenuItem>
            </NavigationMenuList>
        </NavigationMenu>
    )
}

function ListItem({ title, description, children, href, active = false, ...props }: React.ComponentPropsWithoutRef<'li'> & { href: string; title: string; description?: string; active?: boolean }) {
    const icon = React.isValidElement<{ className?: string }>(children)
        ? React.cloneElement(children, { className: cn('size-5', children.props.className) })
        : children

    return (
        <li {...props}>
            <NavigationMenuLink asChild active={active}><Link href={href} aria-current={active ? 'page' : undefined} className="grid grid-cols-[auto_1fr] items-center gap-3 p-2.5"><div className="relative flex size-11 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-background shadow-sm ring-1 ring-foreground/5 transition-transform">{icon}</div><div className="min-w-0 space-y-0.5">
                                    <div className="text-foreground text-sm font-medium">{title}</div>
                                    <p className="text-muted-foreground line-clamp-1 text-xs">{description}</p>
                                </div></Link></NavigationMenuLink>
        </li>
    )
}
