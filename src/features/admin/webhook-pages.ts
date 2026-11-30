// The webhook list and its deliveries load as one lazy chunk: vue-router commits the URL only after
// the route component resolves, so following a "deliveries" link must not wait on the network.
export { default as WebhooksPage } from './WebhooksPage.vue';
export { default as DeliveriesPage } from './DeliveriesPage.vue';
