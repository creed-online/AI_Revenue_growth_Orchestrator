import { prisma } from '../lib/prisma.js';
import { getCampaignResults } from '../services/campaignService.js';

async function runLiveFunnelSyncTest() {
  console.log("===============================================================");
  console.log("⚡ TESTING REAL-TIME CAMPAIGN FUNNEL SYNCHRONIZATION");
  console.log("===============================================================\n");

  // 1. Find or pick an existing campaign that has notifications
  const campaign = await prisma.campaign.findFirst({
    where: {
      notifications: { some: {} },
    },
    include: {
      notifications: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!campaign) {
    console.error("❌ No existing campaign with notifications found in DB.");
    process.exit(1);
  }

  console.log(`1. Target Campaign: #${campaign.id} ("${campaign.name}")`);
  console.log(`   Total notifications associated: ${campaign.notifications.length}`);

  // 2. Fetch baseline live results
  const baselineResults = await getCampaignResults(campaign.id);
  console.log("\n2. Initial Results from getCampaignResults():");
  console.log(`   - Delivered: ${baselineResults.funnel.delivered}`);
  console.log(`   - Opened:    ${baselineResults.funnel.opened}`);
  console.log(`   - Clicked:   ${baselineResults.funnel.clicked}`);
  console.log(`   - Orders:    ${baselineResults.funnel.totalOrders}`);

  // 3. Find an un-opened notification or reset one for testing
  let testNotif = campaign.notifications.find((n) => !n.openedAt);
  if (!testNotif) {
    // Reset the first notification for deterministic verification
    testNotif = campaign.notifications[0];
    await prisma.notificationSend.update({
      where: { id: testNotif.id },
      data: { openedAt: null, clickedAt: null, openCount: 0, clickCount: 0 },
    });
    console.log(`\n   (Reset notification #${testNotif.id} for deterministic test)`);
  }

  const initialOpened = (await getCampaignResults(campaign.id)).funnel.opened;
  console.log(`\n3. Pre-Open Baseline Opened Count: ${initialOpened}`);

  // 4. Simulate Open via tracking route / database
  console.log(`\n4. Simulating Email Open for Token: ${testNotif.trackingToken}...`);
  await prisma.notificationSend.update({
    where: { id: testNotif.id },
    data: {
      openedAt: new Date(),
      openCount: { increment: 1 },
      ipAddress: "127.0.0.1",
      userAgent: "TestMailClient/1.0",
    },
  });

  // 5. Fetch updated results directly via getCampaignResults()
  const postOpenResults = await getCampaignResults(campaign.id);
  console.log(`\n5. Post-Open Results from getCampaignResults():`);
  console.log(`   - Delivered: ${postOpenResults.funnel.delivered}`);
  console.log(`   - Opened:    ${postOpenResults.funnel.opened} (was ${initialOpened})`);
  console.log(`   - Clicked:   ${postOpenResults.funnel.clicked}`);

  if (postOpenResults.funnel.opened !== initialOpened + 1) {
    console.error(`❌ Expected opened to increase by 1 (${initialOpened + 1}), but got ${postOpenResults.funnel.opened}`);
    process.exit(1);
  }
  console.log("   ✅ Open count incremented and synced to results instantly!");

  // 6. Simulate Link Click
  const initialClicked = postOpenResults.funnel.clicked;
  console.log(`\n6. Simulating CTA Click for Token: ${testNotif.trackingToken}...`);
  await prisma.notificationSend.update({
    where: { id: testNotif.id },
    data: {
      clickedAt: new Date(),
      clickCount: { increment: 1 },
    },
  });

  const postClickResults = await getCampaignResults(campaign.id);
  console.log(`\n7. Post-Click Results from getCampaignResults():`);
  console.log(`   - Clicked:   ${postClickResults.funnel.clicked} (was ${initialClicked})`);

  if (postClickResults.funnel.clicked !== initialClicked + 1) {
    console.error(`❌ Expected clicked to increase by 1 (${initialClicked + 1}), but got ${postClickResults.funnel.clicked}`);
    process.exit(1);
  }
  console.log("   ✅ Click count incremented and synced to results instantly!");

  console.log("\n===============================================================");
  console.log("🚀 ALL REAL-TIME SYNC TESTS PASSED SUCCESSFULLY!");
  console.log("===============================================================\n");
}

runLiveFunnelSyncTest()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Test failed with error:", err);
    process.exit(1);
  });
