"use strict";

const LearningProgress =
  require("../models/LearningProgress");


class LearningProgressRepository {

  async findByUserId(userId) {
    return LearningProgress.findOne({
      userId,
    });
  }


  async create(data) {
    return LearningProgress.create(
      data
    );
  }


  async findOrCreate(
    userId,
    targetRole = null
  ) {

    let progress =
      await this.findByUserId(
        userId
      );

    if (!progress) {

      progress =
        await this.create({
          userId,
          targetRole,
          skills: [],
        });
    }

    return progress;
  }


  async updateByUserId(
    userId,
    data
  ) {

    return LearningProgress.findOneAndUpdate(
      {
        userId,
      },
      {
        $set: data,
      },
      {
        new: true,
        runValidators: true,
        upsert: true,
      }
    );
  }


  async deleteByUserId(userId) {

    return LearningProgress.findOneAndDelete({
      userId,
    });
  }
}


module.exports = {

  LearningProgressRepository,

  learningProgressRepository:
    new LearningProgressRepository(),
};