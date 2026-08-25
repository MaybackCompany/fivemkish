import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from "react";
import {
  ArrowCircleUp as ArrowCircleUpGlyph, ArrowClockwise as ArrowClockwiseGlyph, ArrowCounterClockwise as ArrowCounterClockwiseGlyph, ArrowDown as ArrowDownGlyph, ArrowDownRight as ArrowDownRightGlyph, ArrowElbowDownLeft as ArrowElbowDownLeftGlyph, ArrowLeft as ArrowLeftGlyph, ArrowRight as ArrowRightGlyph,
  ArrowSquareOut as ArrowSquareOutGlyph, ArrowUUpLeft as ArrowUUpLeftGlyph, ArrowUp as ArrowUpGlyph, ArrowUpRight as ArrowUpRightGlyph, Barbell as BarbellGlyph, Bell as BellGlyph, BookBookmark as BookBookmarkGlyph, BookOpen as BookOpenGlyph,
  Bookmark as BookmarkGlyph, Books as BooksGlyph, BracketsCurly as BracketsCurlyGlyph, Briefcase as BriefcaseGlyph, Buildings as BuildingsGlyph, Calendar as CalendarGlyph, CalendarCheck as CalendarCheckGlyph, CalendarDots as CalendarDotsGlyph,
  Camera as CameraGlyph, CaretDown as CaretDownGlyph, CaretLeft as CaretLeftGlyph, CaretRight as CaretRightGlyph, CaretUp as CaretUpGlyph, ChartBar as ChartBarGlyph, Chat as ChatGlyph, ChatCircle as ChatCircleGlyph,
  ChatCircleDots as ChatCircleDotsGlyph, ChatText as ChatTextGlyph, Chats as ChatsGlyph, Check as CheckGlyph, CheckCircle as CheckCircleGlyph, CheckSquare as CheckSquareGlyph, Checks as ChecksGlyph, Circle as CircleGlyph,
  CircleDashed as CircleDashedGlyph, CircleNotch as CircleNotchGlyph, ClipboardText as ClipboardTextGlyph, Clock as ClockGlyph, Cloud as CloudGlyph, Code as CodeGlyph, Coins as CoinsGlyph, Compass as CompassGlyph,
  Cookie as CookieGlyph, Copy as CopyGlyph, CornersIn as CornersInGlyph, CornersOut as CornersOutGlyph, Cpu as CpuGlyph, CreditCard as CreditCardGlyph, Crosshair as CrosshairGlyph, Crown as CrownGlyph,
  Cube as CubeGlyph, CurrencyDollar as CurrencyDollarGlyph, CurrencyEur as CurrencyEurGlyph, Database as DatabaseGlyph, Diamond as DiamondGlyph, DoorOpen as DoorOpenGlyph, DotOutline as DotOutlineGlyph, DotsSixVertical as DotsSixVerticalGlyph,
  DotsThree as DotsThreeGlyph, Download as DownloadGlyph, Envelope as EnvelopeGlyph, Eye as EyeGlyph, FileArchive as FileArchiveGlyph, FileArrowDown as FileArrowDownGlyph, FileCode as FileCodeGlyph, FileMagnifyingGlass as FileMagnifyingGlassGlyph,
  FileText as FileTextGlyph, FilmSlate as FilmSlateGlyph, Flag as FlagGlyph, Flame as FlameGlyph, Funnel as FunnelGlyph, GameController as GameControllerGlyph, Gauge as GaugeGlyph, Gear as GearGlyph,
  Gift as GiftGlyph, GitBranch as GitBranchGlyph, Globe as GlobeGlyph, GraduationCap as GraduationCapGlyph, Hammer as HammerGlyph, Handshake as HandshakeGlyph, HardDrive as HardDriveGlyph, HardDrives as HardDrivesGlyph,
  Headphones as HeadphonesGlyph, Headset as HeadsetGlyph, Heart as HeartGlyph, Heartbeat as HeartbeatGlyph, Image as ImageGlyph, ImageSquare as ImageSquareGlyph, Infinity as InfinityGlyph, Info as InfoGlyph,
  Kanban as KanbanGlyph, Key as KeyGlyph, Layout as LayoutGlyph, Lifebuoy as LifebuoyGlyph, Lightbulb as LightbulbGlyph, Lightning as LightningGlyph, Link as LinkGlyph, LinkSimple as LinkSimpleGlyph,
  List as ListGlyph, ListChecks as ListChecksGlyph, ListNumbers as ListNumbersGlyph, Lock as LockGlyph, LockKey as LockKeyGlyph, MagnifyingGlass as MagnifyingGlassGlyph, MagnifyingGlassMinus as MagnifyingGlassMinusGlyph, MagnifyingGlassPlus as MagnifyingGlassPlusGlyph,
  MapPin as MapPinGlyph, MapTrifold as MapTrifoldGlyph, Medal as MedalGlyph, Megaphone as MegaphoneGlyph, Minus as MinusGlyph, MonitorPlay as MonitorPlayGlyph, Moon as MoonGlyph, Mouse as MouseGlyph,
  Note as NoteGlyph, Notebook as NotebookGlyph, Package as PackageGlyph, Palette as PaletteGlyph, PaperPlane as PaperPlaneGlyph, Paperclip as PaperclipGlyph, Path as PathGlyph, PenNib as PenNibGlyph,
  Pencil as PencilGlyph, Percent as PercentGlyph, PictureInPicture as PictureInPictureGlyph, Play as PlayGlyph, PlayCircle as PlayCircleGlyph, Plus as PlusGlyph, Presentation as PresentationGlyph, Pulse as PulseGlyph,
  PushPin as PushPinGlyph, PuzzlePiece as PuzzlePieceGlyph, Question as QuestionGlyph, Radio as RadioGlyph, Receipt as ReceiptGlyph, Repeat as RepeatGlyph, Robot as RobotGlyph, Rocket as RocketGlyph,
  Rows as RowsGlyph, Scan as ScanGlyph, ShareNetwork as ShareNetworkGlyph, Shield as ShieldGlyph, ShieldCheck as ShieldCheckGlyph, ShieldSlash as ShieldSlashGlyph, ShieldWarning as ShieldWarningGlyph, ShoppingBag as ShoppingBagGlyph,
  ShoppingCart as ShoppingCartGlyph, SignOut as SignOutGlyph, Skull as SkullGlyph, Sparkle as SparkleGlyph, SquaresFour as SquaresFourGlyph, Stack as StackGlyph, Star as StarGlyph, Stethoscope as StethoscopeGlyph,
  Storefront as StorefrontGlyph, Sun as SunGlyph, Table as TableGlyph, Tag as TagGlyph, Target as TargetGlyph, Terminal as TerminalGlyph, TextB as TextBGlyph, TextHOne as TextHOneGlyph,
  TextItalic as TextItalicGlyph, TextT as TextTGlyph, TextTSlash as TextTSlashGlyph, Ticket as TicketGlyph, Trash as TrashGlyph, Tray as TrayGlyph, TrendUp as TrendUpGlyph, Trophy as TrophyGlyph,
  Upload as UploadGlyph, User as UserGlyph, UserCheck as UserCheckGlyph, UserCircle as UserCircleGlyph, UserMinus as UserMinusGlyph, UserPlus as UserPlusGlyph, Users as UsersGlyph, Video as VideoGlyph,
  Wallet as WalletGlyph, Warning as WarningGlyph, WarningCircle as WarningCircleGlyph, WarningOctagon as WarningOctagonGlyph, Wrench as WrenchGlyph, X as XGlyph, XCircle as XCircleGlyph,
} from "@phosphor-icons/react/ssr";

type PhosphorWeight = "thin" | "light" | "regular" | "bold" | "fill" | "duotone";

interface PhosphorIconProps extends ComponentPropsWithoutRef<"svg"> {
  alt?: string;
  color?: string;
  size?: string | number;
  weight?: PhosphorWeight;
  mirrored?: boolean;
}

type PhosphorIcon = ForwardRefExoticComponent<
  PhosphorIconProps & RefAttributes<SVGSVGElement>
>;

/**
 * Compatibility seam for the remaining Lucide import surface. It deliberately
 * keeps familiar export names while rendering only semantic Phosphor icons.
 */
export interface LucideProps extends PhosphorIconProps {
  /** Accepted for source compatibility; Phosphor weights control stroke style. */
  absoluteStrokeWidth?: boolean;
}

export type LucideIcon = ForwardRefExoticComponent<
  LucideProps & RefAttributes<SVGSVGElement>
>;

function adapt(Icon: PhosphorIcon): LucideIcon {
  return forwardRef<SVGSVGElement, LucideProps>(function PhosphorCompatIcon(
    { absoluteStrokeWidth, weight = "regular", ...props },
    ref,
  ) {
    void absoluteStrokeWidth;
    return <Icon ref={ref} weight={weight} {...props} />;
  },
  );
}

export const Activity = adapt(PulseGlyph);
export const AlertCircle = adapt(WarningCircleGlyph);
export const AlertTriangle = adapt(WarningGlyph);
export const ArrowDown = adapt(ArrowDownGlyph);
export const ArrowDownRight = adapt(ArrowDownRightGlyph);
export const ArrowLeft = adapt(ArrowLeftGlyph);
export const ArrowRight = adapt(ArrowRightGlyph);
export const ArrowUp = adapt(ArrowUpGlyph);
export const ArrowUpCircle = adapt(ArrowCircleUpGlyph);
export const ArrowUpRight = adapt(ArrowUpRightGlyph);
export const Award = adapt(MedalGlyph);
export const BadgeDollarSign = adapt(CurrencyDollarGlyph);
export const BadgeEuro = adapt(CurrencyEurGlyph);
export const BarChart3 = adapt(ChartBarGlyph);
export const Bell = adapt(BellGlyph);
export const Bold = adapt(TextBGlyph);
export const BookOpen = adapt(BookOpenGlyph);
export const BookOpenCheck = adapt(BookBookmarkGlyph);
export const Bookmark = adapt(BookmarkGlyph);
export const Bot = adapt(RobotGlyph);
export const Box = adapt(CubeGlyph);
export const Boxes = adapt(CubeGlyph);
export const Braces = adapt(BracketsCurlyGlyph);
export const Briefcase = adapt(BriefcaseGlyph);
export const BriefcaseBusiness = adapt(BriefcaseGlyph);
export const Building2 = adapt(BuildingsGlyph);
export const Calendar = adapt(CalendarGlyph);
export const CalendarCheck = adapt(CalendarCheckGlyph);
export const CalendarClock = adapt(CalendarDotsGlyph);
export const CalendarDays = adapt(CalendarGlyph);
export const Camera = adapt(CameraGlyph);
export const Check = adapt(CheckGlyph);
export const CheckCheck = adapt(ChecksGlyph);
export const CheckCircle2 = adapt(CheckCircleGlyph);
export const CheckIcon = adapt(CheckGlyph);
export const ChevronDown = adapt(CaretDownGlyph);
export const ChevronDownIcon = adapt(CaretDownGlyph);
export const ChevronLeft = adapt(CaretLeftGlyph);
export const ChevronRight = adapt(CaretRightGlyph);
export const ChevronRightIcon = adapt(CaretRightGlyph);
export const ChevronUp = adapt(CaretUpGlyph);
export const ChevronUpIcon = adapt(CaretUpGlyph);
export const Circle = adapt(CircleGlyph);
export const CircleAlert = adapt(WarningCircleGlyph);
export const CircleCheck = adapt(CheckCircleGlyph);
export const CircleCheckBig = adapt(CheckCircleGlyph);
export const CircleDashed = adapt(CircleDashedGlyph);
export const CircleDot = adapt(DotOutlineGlyph);
export const CircleHelp = adapt(QuestionGlyph);
export const CirclePlay = adapt(PlayCircleGlyph);
export const CircleX = adapt(XCircleGlyph);
export const Clapperboard = adapt(FilmSlateGlyph);
export const ClipboardCheck = adapt(ClipboardTextGlyph);
export const Clock = adapt(ClockGlyph);
export const Clock3 = adapt(ClockGlyph);
export const Clock4 = adapt(ClockGlyph);
export const Cloud = adapt(CloudGlyph);
export const Code = adapt(CodeGlyph);
export const Code2 = adapt(CodeGlyph);
export const Coins = adapt(CoinsGlyph);
export const Compass = adapt(CompassGlyph);
export const Component = adapt(CubeGlyph);
export const Cookie = adapt(CookieGlyph);
export const Copy = adapt(CopyGlyph);
export const CornerDownLeft = adapt(ArrowElbowDownLeftGlyph);
export const Cpu = adapt(CpuGlyph);
export const CreditCard = adapt(CreditCardGlyph);
export const Crosshair = adapt(CrosshairGlyph);
export const Crown = adapt(CrownGlyph);
export const Database = adapt(DatabaseGlyph);
export const DollarSign = adapt(CurrencyDollarGlyph);
export const DoorOpen = adapt(DoorOpenGlyph);
export const Download = adapt(DownloadGlyph);
export const Dumbbell = adapt(BarbellGlyph);
export const ExternalLink = adapt(ArrowSquareOutGlyph);
export const Eye = adapt(EyeGlyph);
export const FileArchive = adapt(FileArchiveGlyph);
export const FileCheck = adapt(FileTextGlyph);
export const FileCheck2 = adapt(FileTextGlyph);
export const FileCode = adapt(FileCodeGlyph);
export const FileCode2 = adapt(FileCodeGlyph);
export const FileDown = adapt(FileArrowDownGlyph);
export const FileSearch = adapt(FileMagnifyingGlassGlyph);
export const FileText = adapt(FileTextGlyph);
export const Filter = adapt(FunnelGlyph);
export const Flag = adapt(FlagGlyph);
export const Flame = adapt(FlameGlyph);
export const Gamepad2 = adapt(GameControllerGlyph);
export const Gauge = adapt(GaugeGlyph);
export const GaugeCircle = adapt(GaugeGlyph);
export const Gem = adapt(DiamondGlyph);
export const Gift = adapt(GiftGlyph);
export const GitBranch = adapt(GitBranchGlyph);
export const Globe = adapt(GlobeGlyph);
export const GraduationCap = adapt(GraduationCapGlyph);
export const GripVertical = adapt(DotsSixVerticalGlyph);
export const Hammer = adapt(HammerGlyph);
export const Handshake = adapt(HandshakeGlyph);
export const HardDrive = adapt(HardDriveGlyph);
export const Heading1 = adapt(TextHOneGlyph);
export const Headphones = adapt(HeadphonesGlyph);
export const Headset = adapt(HeadsetGlyph);
export const Heart = adapt(HeartGlyph);
export const HeartPulse = adapt(HeartbeatGlyph);
export const HelpCircle = adapt(QuestionGlyph);
export const Image = adapt(ImageGlyph);
export const ImageIcon = adapt(ImageSquareGlyph);
export const Inbox = adapt(TrayGlyph);
const InfinityIcon = adapt(InfinityGlyph);
export { InfinityIcon as Infinity };
export const Info = adapt(InfoGlyph);
export const Italic = adapt(TextItalicGlyph);
export const KanbanSquare = adapt(KanbanGlyph);
export const KeyRound = adapt(KeyGlyph);
export const Layers = adapt(StackGlyph);
export const Layers3 = adapt(StackGlyph);
export const LayoutDashboard = adapt(SquaresFourGlyph);
export const LayoutGrid = adapt(SquaresFourGlyph);
export const LayoutTemplate = adapt(LayoutGlyph);
export const Library = adapt(BooksGlyph);
export const LifeBuoy = adapt(LifebuoyGlyph);
export const Lightbulb = adapt(LightbulbGlyph);
export const Link = adapt(LinkGlyph);
export const Link2 = adapt(LinkSimpleGlyph);
export const List = adapt(ListGlyph);
export const ListChecks = adapt(ListChecksGlyph);
export const ListOrdered = adapt(ListNumbersGlyph);
export const Loader2 = adapt(CircleNotchGlyph);
export const Lock = adapt(LockGlyph);
export const LockKeyhole = adapt(LockKeyGlyph);
export const LogOut = adapt(SignOutGlyph);
export const Mail = adapt(EnvelopeGlyph);
export const Map = adapt(MapTrifoldGlyph);
export const MapPinned = adapt(MapPinGlyph);
export const Maximize2 = adapt(CornersOutGlyph);
export const Megaphone = adapt(MegaphoneGlyph);
export const Menu = adapt(ListGlyph);
export const MessageCircle = adapt(ChatCircleGlyph);
export const MessageCircleMore = adapt(ChatCircleDotsGlyph);
export const MessageSquare = adapt(ChatGlyph);
export const MessageSquareQuote = adapt(ChatTextGlyph);
export const MessagesSquare = adapt(ChatsGlyph);
export const Minimize2 = adapt(CornersInGlyph);
export const Minus = adapt(MinusGlyph);
export const MonitorPlay = adapt(MonitorPlayGlyph);
export const Moon = adapt(MoonGlyph);
export const MoreHorizontal = adapt(DotsThreeGlyph);
export const MousePointer2 = adapt(MouseGlyph);
export const Notebook = adapt(NotebookGlyph);
export const OctagonAlert = adapt(WarningOctagonGlyph);
export const Package = adapt(PackageGlyph);
export const PackageOpen = adapt(PackageGlyph);
export const Palette = adapt(PaletteGlyph);
export const Paperclip = adapt(PaperclipGlyph);
export const PenTool = adapt(PenNibGlyph);
export const Pencil = adapt(PencilGlyph);
export const Percent = adapt(PercentGlyph);
export const PictureInPicture = adapt(PictureInPictureGlyph);
export const PictureInPicture2 = adapt(PictureInPictureGlyph);
export const Pin = adapt(PushPinGlyph);
export const Play = adapt(PlayGlyph);
export const PlayCircle = adapt(PlayCircleGlyph);
export const PlaySquare = adapt(PlayGlyph);
export const Plus = adapt(PlusGlyph);
export const Presentation = adapt(PresentationGlyph);
export const Puzzle = adapt(PuzzlePieceGlyph);
export const Radio = adapt(RadioGlyph);
export const Receipt = adapt(ReceiptGlyph);
export const ReceiptText = adapt(ReceiptGlyph);
export const RefreshCcw = adapt(ArrowCounterClockwiseGlyph);
export const RefreshCw = adapt(ArrowClockwiseGlyph);
export const RemoveFormatting = adapt(TextTSlashGlyph);
export const Repeat = adapt(RepeatGlyph);
export const Rocket = adapt(RocketGlyph);
export const RotateCcw = adapt(ArrowCounterClockwiseGlyph);
export const Route = adapt(PathGlyph);
export const Rows3 = adapt(RowsGlyph);
export const ScanSearch = adapt(ScanGlyph);
export const Search = adapt(MagnifyingGlassGlyph);
export const SearchCheck = adapt(MagnifyingGlassGlyph);
export const Send = adapt(PaperPlaneGlyph);
export const Server = adapt(HardDrivesGlyph);
export const ServerCog = adapt(GearGlyph);
export const Settings = adapt(GearGlyph);
export const Share2 = adapt(ShareNetworkGlyph);
export const Shield = adapt(ShieldGlyph);
export const ShieldAlert = adapt(ShieldWarningGlyph);
export const ShieldCheck = adapt(ShieldCheckGlyph);
export const ShieldOff = adapt(ShieldSlashGlyph);
export const ShoppingBag = adapt(ShoppingBagGlyph);
export const ShoppingCart = adapt(ShoppingCartGlyph);
export const Skull = adapt(SkullGlyph);
export const Sparkles = adapt(SparkleGlyph);
export const SquareActivity = adapt(PulseGlyph);
export const SquareCheckBig = adapt(CheckSquareGlyph);
export const Star = adapt(StarGlyph);
export const Stethoscope = adapt(StethoscopeGlyph);
export const StickyNote = adapt(NoteGlyph);
export const Store = adapt(StorefrontGlyph);
export const Sun = adapt(SunGlyph);
export const Table2 = adapt(TableGlyph);
export const Tag = adapt(TagGlyph);
export const Tags = adapt(TagGlyph);
export const Target = adapt(TargetGlyph);
export const Terminal = adapt(TerminalGlyph);
export const TerminalSquare = adapt(TerminalGlyph);
export const Ticket = adapt(TicketGlyph);
export const TicketPercent = adapt(TicketGlyph);
export const Trash2 = adapt(TrashGlyph);
export const TrendingUp = adapt(TrendUpGlyph);
export const TriangleAlert = adapt(WarningGlyph);
export const Trophy = adapt(TrophyGlyph);
export const Type = adapt(TextTGlyph);
export const Undo2 = adapt(ArrowUUpLeftGlyph);
export const Upload = adapt(UploadGlyph);
export const User = adapt(UserGlyph);
export const UserCheck = adapt(UserCheckGlyph);
export const UserPlus = adapt(UserPlusGlyph);
export const UserRound = adapt(UserCircleGlyph);
export const UserX = adapt(UserMinusGlyph);
export const Users = adapt(UsersGlyph);
export const Users2 = adapt(UsersGlyph);
export const UsersRound = adapt(UsersGlyph);
export const Video = adapt(VideoGlyph);
export const Wallet = adapt(WalletGlyph);
export const Wrench = adapt(WrenchGlyph);
export const X = adapt(XGlyph);
export const XCircle = adapt(XCircleGlyph);
export const Zap = adapt(LightningGlyph);
export const ZoomIn = adapt(MagnifyingGlassPlusGlyph);
export const ZoomOut = adapt(MagnifyingGlassMinusGlyph);
