// Backward-compatible import seam for admin tooling. The canonical clean-launch
// cluster and pillar contract lives in a framework-neutral library module.
export {
  TOPIC_CLUSTERS,
  clusterCounts,
  type TopicCluster,
} from "@/lib/content-launch-policy";
