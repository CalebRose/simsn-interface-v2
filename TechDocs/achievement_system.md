# Achievements

This document goes over the proposed achievement system for SimSN. Achievements are accolades that can be earned for users during their career and time at SimSN. It's to indicate what they've achieved from victories in games to participation in forums and chat.

## Achievement Structure

```
export interface Achievement {
id: string;
userId: string;
createdAt: Timestamp;
title: string;
league: string;
teamId: number;
seasonId: number;
description: string;
achievementTypeID: number;
oneTime: boolean;
}
```

This is the proposed structure for the Achievement interface that each achievement document will appear as. There is also a CSV in the /TechDocs directory which includes a full list of all the current achievements.

## Earning Achievements

Some achievements can be earned through using the site and through simulation results. For some achievements that can be earned through specific actions like revoking a scholarship, creating a custom croot, and posting on the forums. Because of this, I think it's important that a reusable function be built where we can intake the achievement type and earn it to the specific user as is.

### Regarding AI teams

Teams that are not owned by a coach cannot earn an achievement. Any team that has the following coach cannot earn an achievement: "", "AI", "ai". Any username that is "", or "AI", or "ai" cannot earn an achievement either.

### League Specific Achievements

Some of these achievements will be attained after specific merits such as playing specific opponents or making it to certain milestones in the post season. For these achievements, we will need to create a reusable function in golang. Don't worry about that, I will likely copy+paste this file into the respective code repository for exactly that.

### Confirming that users cannot earn the same achievement twice.

We will need to keep record of all of the different types of achievements that can be achieved within a json file within the \_constants directory. the achievements listed here will be by achievementTypeID, and will indicate how often the achievement can be aquired. Additionally, the `oneTime` property can be used to indicate whether an achievement can be earned or repeated.

So, basically, if an achievement has `oneTime` === true, or has a seasonId > 0, there cannot be a repeated earned achievement.

### Where we can see achievements

Achievements can be viewed on the profile page. There's an existing part of the profile page right now specifically for achievements. A user's achievements can be viewed in that section specifically. Additionally, a user vieweing their own profile can select whether an achievement they have earned can be shown/hidden on the profile page. Additionally, users can select up to 3 achievements they want to have shown next to their username on forum posts. Pretty cool, huh?
